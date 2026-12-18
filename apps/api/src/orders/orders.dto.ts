import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsBoolean, IsNumber, IsDateString, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { FulfilmentType, OrderStatus, PaymentMethod } from '@prisma/client';

export class CheckoutItemDto {
  @IsString() productId: string;
  @IsOptional() @IsString() variantId?: string;
  @IsInt() @Min(1) @Max(20) quantity: number;
  @IsOptional() @IsString() @MaxLength(200) personalization?: string;
}

export class CheckoutDto {
  @IsString() storeId: string;
  @ValidateNested({ each: true }) @Type(() => CheckoutItemDto) @ArrayMinSize(1) @ArrayMaxSize(30)
  items: CheckoutItemDto[];
  @IsEnum(FulfilmentType) fulfilment: FulfilmentType;
  @IsOptional() @IsString() deliveryMunicipality?: string;
  @IsOptional() @IsString() @MaxLength(300) deliveryAddress?: string;
  @IsOptional() @IsString() @MaxLength(300) deliveryReference?: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) deliveryLat?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) deliveryLng?: number;
  @IsOptional() @IsString() @MaxLength(100) recipientName?: string;
  @IsOptional() @Matches(/^\+?[\d\s]{9,15}$/) recipientPhone?: string;
  @IsOptional() @IsDateString() scheduledFor?: string;
  @IsOptional() @IsString() windowLabel?: string;
  @IsOptional() @IsBoolean() isGift?: boolean;
  @IsOptional() @IsString() @MaxLength(500) giftMessage?: string;
  @IsOptional() @IsBoolean() hideSender?: boolean;
  @IsOptional() @IsBoolean() giftWrap?: boolean;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsString() couponCode?: string;
}

export class PayDto {
  @IsEnum(PaymentMethod) method: PaymentMethod;
  @IsOptional() @Matches(/^\+?[\d\s]{9,15}$/, { message: 'Número Multicaixa Express inválido' }) phone?: string;
}

export class TransitionDto {
  @IsEnum(OrderStatus) to: OrderStatus;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
  @IsOptional() @IsString() code?: string;
}
