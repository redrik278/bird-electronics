import {noStore} from '../../../../../../lib/v15/security.mjs';

// Browser redirects NEVER authorize payment; only server-side provider validation via IPN.
export async function GET(){return noStore({message:'Payment response received. Use the order receipt to check confirmation; payment status is verified server-side.'});}
export async function POST(){return noStore({message:'Payment response received. Order confirmation is pending server-side validation.'});}
