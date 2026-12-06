
import {
  IsArray,
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

export class GenerateDesignDto {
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

  @IsOptional()
  @IsString()
  brandKitId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  references?: string[];
}
