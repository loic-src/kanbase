import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DESCRIPTION_MAX } from '@kanbase/shared';
import { IsOptional, ValidateBy } from 'class-validator';
import { RICH_TEXT_JSON_MAX, richTextProblem } from './rich-text.js';

const EXAMPLE = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Galerie en ' },
        { type: 'text', text: 'trois colonnes', marks: [{ type: 'bold' }] },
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
      example: EXAMPLE,
      description:
        `A Tiptap document; null clears it. Nodes: paragraph, heading (level 1-6), bulletList, orderedList, listItem, blockquote, codeBlock, horizontalRule, hardBreak, text. ` +
        `Marks: bold, italic, strike, code, link (http, https or mailto). At most ${DESCRIPTION_MAX} characters of text and ${RICH_TEXT_JSON_MAX} of JSON; never empty.`,
    }),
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
