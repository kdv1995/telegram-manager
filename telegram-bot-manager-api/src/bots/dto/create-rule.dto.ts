import { ModerationAction } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateRuleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Transform(trim)
  keyword!: string;

  @IsEnum(ModerationAction)
  action!: ModerationAction;
}
