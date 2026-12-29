import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  DESCRIPTION_MAX,
  RICH_TEXT_JSON_MAX,
  richTextProblem,
} from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsOptional, ValidateBy } from 'class-validator';

/**
 * PostgreSQL refuses two things in a JSON text: the NUL character, and half
 * an emoji, which a paste can bring in. Replaced by the usual "\ufffd" rather
 * than refused: the user could not find what to correct.
 */
const storable = (value: unknown): unknown =>
  value === undefined
    ? undefined
    : JSON.parse(JSON.stringify(value), (_key, part: unknown) =>
        typeof part === 'string'
          ? part.replace(/\0|\p{Surrogate}/gu, '\ufffd')
          : part,
      );

export const RICH_TEXT_EXAMPLE = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Gallery in ' },
        { type: 'text', text: 'three columns', marks: [{ type: 'bold' }] },
      ],
    },
  ],
};

/**
 * A rich text (the editor's Tiptap JSON), checked by richTextProblem();
 * null clears it.
 */
export const RichTextField = () =>
  applyDecorators(
    ApiPropertyOptional({
      type: 'object',
      additionalProperties: true,
      nullable: true,
      example: RICH_TEXT_EXAMPLE,
      description:
        `A Tiptap document; null clears it. Nodes: paragraph, heading (level 1-6), bulletList, orderedList, listItem, blockquote, codeBlock, horizontalRule, hardBreak, text. ` +
        `Marks: bold, italic, strike, code, link (http, https or mailto). At most ${DESCRIPTION_MAX} characters of text and ${RICH_TEXT_JSON_MAX} of JSON; never empty.`,
    }),
    Transform(({ value }: { value: unknown }) => storable(value)),
    IsOptional(),
    ValidateBy({
      name: 'richText',
      validator: {
        validate: (value) => richTextProblem(value) === null,
        defaultMessage: (args) =>
          `${args?.property} must be a rich text document: ${richTextProblem(args?.value)}`,
      },
    }),
  );
