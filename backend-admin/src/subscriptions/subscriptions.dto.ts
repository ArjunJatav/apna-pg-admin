import { IsString, MinLength } from 'class-validator';

export class CreateOrderDto {
  /** Plan code, like `starter`. */
  @IsString() planCode!: string;
}

export class VerifyPaymentDto {
  @IsString() @MinLength(1) orderId!: string;
  @IsString() @MinLength(1) paymentId!: string;
  @IsString() @MinLength(1) signature!: string;
}
