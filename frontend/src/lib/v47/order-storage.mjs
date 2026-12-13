/* Order requests are separate from paid/verified v15 orders.
 * No funds are collected or reserved by this table.
 */
import {getDb} from '../v15/db.mjs';
let setupPromise;
export async function getOrderRequestDb(){
 const db=await getDb();
 if(!setupPromise){
   setupPromise=db`CREATE TABLE IF NOT EXISTS bird_v47_order_requests (
      id uuid PRIMARY KEY,
      idempotency_hash text UNIQUE NOT NULL,
      customer_name text NOT NULL,
      customer_email text NOT NULL,
      customer_phone text NOT NULL,
      customer_phone_hash text NOT NULL,
      customer_address text NOT NULL,
      region text NOT NULL CHECK (region IN ('dhaka','outside')),
      preferred_method text NOT NULL CHECK (preferred_method IN ('cod','manual_bkash','manual_nagad')),
      items jsonb NOT NULL,
      status text NOT NULL DEFAULT 'pending_confirmation',
      created_at timestamptz NOT NULL DEFAULT now()
   )`.catch(error=>{setupPromise=undefined;throw error;});
 }
 await setupPromise;
 return db;
}
