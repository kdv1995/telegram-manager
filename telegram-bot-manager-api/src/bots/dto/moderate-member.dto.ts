import { IsEnum } from 'class-validator';

import { ModerateMemberAction } from '../../bot-automation/moderation.types';

export class ModerateMemberDto {
  @IsEnum(ModerateMemberAction)
  action!: ModerateMemberAction;
}
