import { Body, Controller, ForbiddenException, Param, Post } from '@nestjs/common';
import { IsIn, IsInt, IsOptional } from 'class-validator';
import { Public } from '../common/auth';
import { PaymentGateway } from './payment-gateway.service';
import { PaymentsService } from './payments.service';
import { SandboxMulticaixaProvider, SIGNATURE_HEADER } from './providers/sandbox-mcx.provider';

class SimulateDto {
  @IsIn(['CONFIRMED', 'FAILED']) status: 'CONFIRMED' | 'FAILED';
  @IsOptional() @IsInt() amount?: number;
}

/**
 * Plays the role of the customer's phone in sandbox mode. Disabled unless
 * MCX_PROVIDER=sandbox, so it can never confirm real payments.
 */
@Public()
@Controller('payments/sandbox')
export class SandboxController {
  constructor(private gateway: PaymentGateway, private payments: PaymentsService) {}

  @Post(':ref/simulate')
  async simulate(@Param('ref') ref: string, @Body() dto: SimulateDto) {
    const provider = this.gateway.byName('sandbox');
    if (!(provider instanceof SandboxMulticaixaProvider)) throw new ForbiddenException('Sandbox desativado');
    const { body, signature } = provider.simulate(ref, dto.status, dto.amount);
    return this.payments.handleWebhook('sandbox', Buffer.from(body), { [SIGNATURE_HEADER]: signature });
  }
}
