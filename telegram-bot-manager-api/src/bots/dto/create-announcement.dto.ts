import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateAnnouncementDto {
  @IsString()
  @Transform(trimValue)
  chatId!: string;

  @IsString()
  @MaxLength(4000)
  @Transform(trimValue)
  text!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(trimValue)
  buttonLabel?: string;

  @IsOptional()
  @IsUrl()
  buttonUrl?: string;

  @IsDateString()
  scheduleAt!: string;

  @IsOptional()
  @IsInt()
  @Min(60)
  repeatIntervalSeconds?: number;

  @IsOptional()
  @IsInt()
  @Min(60)
  pinDurationSeconds?: number;
}
