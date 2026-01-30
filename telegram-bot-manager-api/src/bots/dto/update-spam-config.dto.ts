import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdateSpamConfigDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  maxMessagesPerMinute?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxLinksPerMinute?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxForwardsPerMinute?: number;
}
