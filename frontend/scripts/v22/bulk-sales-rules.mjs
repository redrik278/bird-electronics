// Bird Electronics v22: pure, dependency-free validation for supplier-attested bulk inventory.
// No automatic stock or supplier/rights attestations are inferred from prices.
export const EXACT_ID = /^[a-f0-9]{32}$/;
export const REQUIRED_HEADERS = ['id','actual_stock','supplier_verified','warranty_verified','image_rights_verified'];

export function csvCell(value){return '"'+String(value??'').replace(/"/g,'""')+'"';}
export function toCsv(rows,headers){return [headers.join(','),...rows.map(row=>headers.map(h=>csvCell(row[h])).join(','))].join('\r\n')+'\r\n';}

export function parseCsv(input){
  const text = String(input||'').replace(/^\uFEFF/,'');
  const rows=[];let current=[],cell='',inQuotes=false,justClosedQuote=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(inQuotes){
      if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}
      else if(ch==='"'){inQuotes=false;justClosedQuote=true;}
      else {cell+=ch;}
      continue;
    }
    if(ch==='"'){
      if(cell!==''||justClosedQuote)throw new Error('Invalid CSV quotation');
      inQuotes=true;
    } else if(ch===','){
      current.push(cell);cell='';justClosedQuote=false;
    }else if(ch==='\n'||ch==='\r'){
      if(ch==='\r'&&text[i+1]==='\n')i++;
      current.push(cell);cell='';justClosedQuote=false;
      if(current.some(v=>v.trim())) rows.push(current);
      current=[];
    }else{
      if(justClosedQuote && !/\s/.test(ch))throw new Error('Invalid characters after CSV quoted cell');
      if(!justClosedQuote)cell+=ch;
    }
  }
  if(inQuotes)throw new Error('Unclosed quoted CSV cell');
  if(cell||current.length){current.push(cell);if(current.some(v=>v.trim()))rows.push(current);}
  if(rows.length<1)throw new Error('Empty CSV');
  const headers=rows[0].map(h=>h.trim().toLowerCase());
  if(new Set(headers).size!==headers.length)throw new Error('Duplicate CSV headers');
  for(const h of REQUIRED_HEADERS){if(!headers.includes(h))throw new Error(`Missing CSV header: ${h}`);}
  return rows.slice(1).map((cells,index)=>{
    if(cells.length!==headers.length)throw new Error(`CSV line ${index+2} has incorrect number of columns`);
    return Object.fromEntries(headers.map((h,i)=>[h,cells[i].trim()]));
  });
}

export function validateActualInventoryRows(rows){
  if(!Array.isArray(rows)||rows.length<1||rows.length>1147)throw new Error('Supply between 1 and 1147 complete inventory records');
  const seen=new Set();
  return rows.map((r,index)=>{
    const n=index+2,id=String(r.id||'').trim().toLowerCase();
    if(!EXACT_ID.test(id))throw new Error(`CSV line ${n}: invalid product ID`);
    if(seen.has(id))throw new Error(`CSV line ${n}: repeated product ID`);
    seen.add(id);
    const stockText=String(r.actual_stock||'').trim();
    if(!/^[1-9]\d{0,5}$/.test(stockText)||Number(stockText)>100000)throw new Error(`CSV line ${n}: enter actual unreserved stock 1–100000`);
    for(const key of ['supplier_verified','warranty_verified','image_rights_verified']){
      if(r[key] !== 'YES')throw new Error(`CSV line ${n}: ${key} must explicitly be YES after verification`);
    }
    return {id,actualStock:Number(stockText)};
  });
}

export function assertSaleEligibility(p){
  if(!p)throw new Error('Product ID missing from database');
  if(!Number.isSafeInteger(Number(p.price_bdt))||Number(p.price_bdt)<=0)throw new Error('Product has no approved selling price');
  if(!p.price_approved || Number(p.approved_price_bdt)!==Number(p.price_bdt))throw new Error('Product selling price was changed since merchant approval');
  const model=String(p.model||'').trim();
  if(!model||model.toLowerCase()==='not stated')throw new Error('Product must have an identifiable model');
  if(/^(singer|rangs)(?:\s|$)/i.test(String(p.brand||'').trim()))throw new Error('Excluded brand');
  if(p.active)throw new Error('Product is already live; edit it through the admin panel to avoid overwriting reserved stock');
  return true;
}
