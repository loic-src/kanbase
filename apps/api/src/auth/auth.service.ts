import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SessionToken } from './auth.constants.js';
import { UpdateProfileDto } from './dto/account.dto.js';
import { CredentialsDto, RegisterDto } from './dto/credentials.dto.js';

export const hashPassword = (password: string) =>
  argon2.hash(password, { type: argon2.argon2id });

/** Turns the unique email's violation into a 409. */
async function refuseTakenEmail(write: Promise<User>): Promise<User> {
  try {
    return await write;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Email already registered');
    }
    throw error;
  }
}

@Injectable()
export class AuthService {
  /** Verified when the email is unknown, so both cases take the same time. */
  private readonly dummyHash = argon2.hash('dummy-password-for-timing');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register({
    email,
    password,
    firstName,
    lastName,
  }: RegisterDto): Promise<User> {
    const passwordHash = await hashPassword(password);
    return refuseTakenEmail(
      this.prisma.user.create({
        data: { email, passwordHash, firstName, lastName },
      }),
    );
  }

  async login({ email, password }: CredentialsDto): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await argon2.verify(hash, password);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return user;
  }

  updateProfile(
    user: User,
    { firstName, lastName }: UpdateProfileDto,
  ): Promise<User> {
    return this.prisma.user.update({
      where: { id: user.id },
      data: { firstName, lastName },
    });
  }

  /**
   * Asked again before a sensitive change. 403, not 401: the session is
   * valid, and the web app takes any 401 for a lost session.
   */
  async checkPassword(user: User, password: string): Promise<void> {
    if (!(await argon2.verify(user.passwordHash, password))) {
      throw new ForbiddenException('Wrong current password');
    }
  }

  /** A new address is not confirmed yet. */
  async changeEmail(user: User, email: string): Promise<User> {
    if (email === user.email) return user;
    return refuseTakenEmail(
      this.updateCredentials(user, { email, emailVerifiedAt: null }),
    );
  }

  /** Closes every open session: the caller opens a new one for this device. */
  async changePassword(user: User, password: string): Promise<User> {
    const passwordHash = await hashPassword(password);
    return this.updateCredentials(user, {
      passwordHash,
      sessionVersion: { increment: 1 },
    });
  }

  signSession(user: User): Promise<string> {
    const session: SessionToken = {
      sub: user.id,
      version: user.sessionVersion,
    };
    return this.jwt.signAsync(session);
  }

  /** Also cancels a pending "forgot password" link: it was for the old ones. */
  private async updateCredentials(
    user: User,
    data: Prisma.UserUpdateInput,
  ): Promise<User> {
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    ]);
    return updated;
  }
}
