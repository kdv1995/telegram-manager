import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const trimValue = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateBotDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Transform(trimValue)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Transform(trimValue)
  token!: string;
}
