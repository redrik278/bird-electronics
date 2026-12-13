import {enabledPaymentOptions} from '../../../../lib/v18/manual.mjs';
import {noStore} from '../../../../lib/v15/security.mjs';
export const runtime='nodejs';
export async function GET(){return noStore({ok:true,methods:enabledPaymentOptions(),gatewayDeferred:true});}
