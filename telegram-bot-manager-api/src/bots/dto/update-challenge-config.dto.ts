import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { ChallengeType } from '@prisma/client';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateChallengeConfigDto {
  @IsOptional()
  @IsEnum(ChallengeType)
  type?: ChallengeType;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Transform(trimValue)
  keyword?: string;

  @IsOptional()
  @IsInt()
  @Min(10)
  timeoutSeconds?: number;

  @IsOptional()
  @IsBoolean()
  kickOnFail?: boolean;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
