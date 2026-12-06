import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CredentialsDto, RegisterDto } from './dto/credentials.dto.js';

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
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    try {
      return await this.prisma.user.create({
        data: { email, passwordHash, firstName, lastName },
      });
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

  async login({ email, password }: CredentialsDto): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await argon2.verify(hash, password);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return user;
  }

  signSession(user: User): Promise<string> {
    return this.jwt.signAsync({ sub: user.id });
  }
}
