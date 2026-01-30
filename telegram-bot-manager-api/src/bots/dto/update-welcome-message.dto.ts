import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const toOptional = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export class UpdateWelcomeMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(toOptional)
  welcomeMessage?: string | null;
}
