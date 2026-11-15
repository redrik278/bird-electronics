export type PaymentReview={action:'verify_manual'|'reject_manual'|'verify_cod';confirm:true;evidence:string;providerChecked?:boolean;courierChecked?:boolean;ledgerReference?:string;courierReference?:string;ledgerAmount?:number;reason?:string};
export function parseReviewAction(input:unknown):PaymentReview;
export function requireManualClaimReady(row:unknown,action:PaymentReview):true;
export function requireCodReady(row:unknown,action:PaymentReview):true;
export function reviewPayment(db:any,orderId:string,raw:unknown,actor:string):Promise<{ok:true;action:string;orderId:string}>;
