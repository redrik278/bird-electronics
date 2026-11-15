import {NextResponse} from 'next/server';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {getDb} from '../../../../../lib/v15/db.mjs';
import {validVerifiedInventoryId,parseVerifiedInventoryEdit} from '../../../../../lib/v15/merchant-inventory.mjs';

const headers = {'Cache-Control':'private, no-store, max-age=0'};
function error(message,status){return NextResponse.json({error:message},{status,headers});}

export async function PATCH(req,{params}) {
  if (!sameOrigin(req)) return error('Invalid request origin',403);
  let merchant;
  try {merchant = await sessionFor(req);} catch {return error('Authentication unavailable',503);}
  if (merchant?.role !== 'admin') return error('Forbidden',403);
  const {id} = await params;
  if (!validVerifiedInventoryId(id)) return error('Invalid product id',400);
  try {
    const raw = await req.text();
    if (raw.length > 6000) return error('Request too large',413);
    let body;
    try {body=JSON.parse(raw);} catch {return error('Invalid JSON',400);}
    const db = await getDb();
    const outcome = await db.begin(async tx=>{
      const [before] = await tx`SELECT id,brand,model,title,price_bdt,stock_available,active,
        supplier_verified,warranty_verified,image_rights_verified,
        updated_at::text AS version
        FROM v15_products WHERE id=${id} FOR UPDATE`;
      if (!before) return {status:404,error:'Product not found'};
      let edit;
      try {edit=parseVerifiedInventoryEdit(body,before);} catch(e) {return {status:400,error:e.message};}
      if (edit.expectedVersion!==before.version) return {status:409,error:'This product changed since you opened it. Reload and review before saving.'};
      const [after] = await tx`UPDATE v15_products SET
        price_bdt=${edit.priceBdt},
        stock_available=${edit.availableStock},
        supplier_verified=${edit.supplierVerified},
        warranty_verified=${edit.warrantyVerified},
        image_rights_verified=${edit.imageRightsVerified},
        active=${edit.active},
        verified_at=CASE WHEN ${edit.supplierVerified} AND ${edit.warrantyVerified} AND ${edit.imageRightsVerified}
          THEN COALESCE(verified_at,NOW()) ELSE NULL END,
        updated_at=NOW()
        WHERE id=${id}
        RETURNING id,price_bdt,stock_available,active,updated_at::text AS version`;
      await tx`INSERT INTO v15_audit(actor,action,subject,detail)
        VALUES(${merchant.id},'merchant-inventory-edit',${id},${JSON.stringify({
          old:{price:before.price_bdt,stock:before.stock_available,active:before.active},
          new:{price:after.price_bdt,stock:after.stock_available,active:after.active},
          verification:{supplier:edit.supplierVerified,warranty:edit.warrantyVerified,imageRights:edit.imageRightsVerified}
        })}::jsonb)`;
      return {status:200,product:after};
    });
    if (outcome.status!==200) return error(outcome.error,outcome.status);
    return NextResponse.json({ok:true,product:outcome.product},{headers});
  } catch {
    return error('Inventory update failed. No changes were committed.',500);
  }
}
