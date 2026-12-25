import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsNumber, IsUUID } from 'class-validator';
import { randomUUID } from 'crypto';
import { Public } from '../../common/decorators/public.decorator';

class MockChargeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  transactionId: string;

  @ApiProperty({ example: 149.97 })
  @IsNumber()
  amount: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  orderId: string;
}

@ApiTags('internal')
@Public()
@Controller('internal/mock-processor')
export class MockProcessorController {
  @Post('charge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mock payment processor — always returns success' })
  charge(@Body() _body: MockChargeDto) {
    return {
      success: true,
      reference: `mock-${randomUUID()}`,
    };
  }
}
