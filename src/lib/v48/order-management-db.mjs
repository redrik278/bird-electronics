import {getOrderRequestDb} from '../v47/order-storage.mjs';
import {validateAdminMutation} from './order-management.mjs';
import {decodeStoredOrderItems} from '../v49/stored-order-items.mjs';
let migration;
export async function getManagedOrderRequestDb(){
 const db=await getOrderRequestDb();
 if(!migration){
  migration=(async()=>{
   await db`ALTER TABLE bird_v47_order_requests
     ADD COLUMN IF NOT EXISTS unit_prices_bdt jsonb,
     ADD COLUMN IF NOT EXISTS delivery_bdt integer,
     ADD COLUMN IF NOT EXISTS subtotal_bdt bigint,
     ADD COLUMN IF NOT EXISTS total_bdt bigint,
     ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
     ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now()`;
   await db`CREATE TABLE IF NOT EXISTS bird_v48_order_request_events (
      id bigserial PRIMARY KEY,
      request_id uuid NOT NULL REFERENCES bird_v47_order_requests(id),
      actor_id text NOT NULL,
      action text NOT NULL,
      old_status text NOT NULL,
      new_status text NOT NULL,
      detail jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch(error=>{migration=undefined;throw error});
 }
 await migration;
 return db;
}
export async function applyAdminOrderRequestAction(db,id,actorId,body){
 return db.begin(async tx=>{
  const rows=await tx`SELECT id::text,status,items::text AS items_json,unit_prices_bdt,delivery_bdt,
      subtotal_bdt::int,total_bdt::int FROM bird_v47_order_requests
      WHERE id=${id}::uuid FOR UPDATE`;
  if(rows.length!==1) return {ok:false,code:'not_found',error:'Order request not found'};
  const saved=rows[0];
  saved.items=decodeStoredOrderItems(saved.items_json);
  // PostgreSQL bigint values may be strings depending on adapter.
  saved.total_bdt=saved.total_bdt==null?null:Number(saved.total_bdt);
  const action=validateAdminMutation(body,saved);
  if(action.action==='save_prices'){
   const p=action.quote;
   await tx`UPDATE bird_v47_order_requests SET
     unit_prices_bdt=${JSON.stringify(p.unitPricesBdt)}::jsonb,
     delivery_bdt=${p.deliveryBdt}, subtotal_bdt=${p.subtotalBdt},
     total_bdt=${p.totalBdt}, updated_at=now() WHERE id=${id}::uuid`;
   await tx`INSERT INTO bird_v48_order_request_events
     (request_id,actor_id,action,old_status,new_status,detail)
     VALUES(${id}::uuid,${actorId},'save_prices',${saved.status},${saved.status},
       ${JSON.stringify({unitPricesBdt:p.unitPricesBdt,deliveryBdt:p.deliveryBdt,totalBdt:p.totalBdt})}::jsonb)`;
   return {ok:true,orderId:id,status:saved.status,totalBdt:p.totalBdt,
     message:'Final prices saved. Confirm the order only after agreeing the total with the customer.'};
  }
  const next=action.status;
  await tx`UPDATE bird_v47_order_requests SET status=${next},
     confirmed_at=CASE WHEN ${next}='confirmed' THEN now() ELSE confirmed_at END,
     updated_at=now() WHERE id=${id}::uuid`;
  await tx`INSERT INTO bird_v48_order_request_events
     (request_id,actor_id,action,old_status,new_status,detail)
     VALUES(${id}::uuid,${actorId},'set_status',${saved.status},${next},'{}'::jsonb)`;
  return {ok:true,orderId:id,status:next, message:next==='confirmed'
    ?'Order confirmed. This does not mark payment as received; contact customer to arrange payment.'
    :'Order status updated. No payment was automatically recorded.'};
 });
}
