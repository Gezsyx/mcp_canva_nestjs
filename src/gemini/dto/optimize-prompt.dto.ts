
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  MaxLength,
} from 'class-validator';

export class OptimizePromptDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  prompt: string;

  @IsOptional()
  @IsString()
  designType?: string;

  @IsOptional()
  @IsString()
  targetAudience?: string;

  @IsOptional()
  @IsString()
  preferredStyle?: string;
}
