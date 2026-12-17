const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});

const REQUIRED_COLUMNS={
 users:["id","name","email","password_hash","password_salt","country","language","currency","currency_unit","calendar","timezone","week_start","date_locale","number_locale","numbering_system","security_disabled","settings_updated_at","verified","created_at","auth_provider","account_type","business_name"],
 auth_codes:["id","user_id","code_hash","purpose","expires_at","created_at","link_hash"],
 sessions:["id","user_id","token_hash","expires_at","created_at","password_verified_at"],
 rate_limits:["rate_key","window_start","count"],
 auth_locks:["email_hash","failed_count","window_start","locked_until"],
 user_security:["user_id","method","secret_salt","secret_hash","pin_length","failed_count","locked_until","onboarding_complete","created_at","updated_at"],
 user_webauthn_credentials:["credential_id","user_id","public_key","sign_count","transports","created_at","last_used_at"],
 user_webauthn_challenges:["id","user_id","purpose","challenge_hash","expires_at","created_at"],
 financial_accounts:["id","user_id","name","account_type","currency","currency_exponent","opening_balance_minor","created_at","updated_at","archived_at"],
 financial_categories:["id","user_id","category_key","kind","name_fa","name_en","name_ku","name_ar","name_tr","name_es","name_fr","name_de","is_default","created_at","updated_at","archived_at"],
 financial_transfers:["id","user_id","from_account_id","to_account_id","amount_minor","currency","occurred_on","created_at","updated_at","deleted_at"],
 financial_transactions:["id","user_id","account_id","category_id","transfer_id","kind","amount_minor","currency","occurred_on","merchant","source","created_at","updated_at","deleted_at"],
 financial_settings:["user_id","default_currency","week_start","calendar","locale","created_at","updated_at"],
 financial_receipts:["id","user_id","object_key","mime_type","size_bytes","transaction_id","created_at"],
 financial_checks:["id","user_id","account_id","direction","amount_minor","currency","check_number","counterparty","issue_date","due_date","status","settled_on","note","created_at","updated_at","deleted_at"],
 password_reset_codes:["id","user_id","code_hash","code_salt","attempts","expires_at","created_at","verified_at","ticket_hash","ticket_expires_at","consumed_at"]
};

export async function onRequestGet({request,env}){
 const branch=String(env.CF_PAGES_BRANCH||"");
 const hostname=new URL(request.url).hostname.toLowerCase();
 const productionHost=hostname==="homa-accounting-4as.pages.dev";
 const environment=productionHost?"production":"preview";
 if((!branch&&env.TEST_EMAIL_CAPTURE!=="1")||branch==="main")return new Response("Not Found",{status:404,headers:{"cache-control":"no-store"}});
 const vars={
  DB:!!env.DB,
  GOOGLE_CLIENT_ID:!!env.GOOGLE_CLIENT_ID,
  EMAIL_BRIDGE_URL:!!env.EMAIL_BRIDGE_URL,
  EMAIL_BRIDGE_SECRET:!!env.EMAIL_BRIDGE_SECRET,
  TEST_EMAIL_CAPTURE:env.TEST_EMAIL_CAPTURE==="1",
  RECEIPT_STORAGE:!!env.RECEIPTS_DB,
  WORKERS_AI:!!env.AI
 };
 let connected=false,missingTables=[],missingColumns={},receiptStorageConnected=false,receiptStorageSchemaOk=false,receiptStorageMissing=[];
 if(env.DB){
  try{
   const probe=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
   const names=new Set((probe.results||[]).map(x=>x.name));
   for(const [table,columns] of Object.entries(REQUIRED_COLUMNS)){
    if(!names.has(table)){missingTables.push(table);continue}
    const info=await env.DB.prepare("PRAGMA table_info("+table+")").all();
    const actual=new Set((info.results||[]).map(x=>x.name));
    const missing=columns.filter(c=>!actual.has(c));
    if(missing.length)missingColumns[table]=missing;
   }
   connected=true;
  }catch{connected=false}
 }
 if(env.RECEIPTS_DB){try{const probe=await env.RECEIPTS_DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='receipt_images'").first();if(probe){const info=await env.RECEIPTS_DB.prepare("PRAGMA table_info(receipt_images)").all(),actual=new Set((info.results||[]).map(x=>x.name));const required=["id","user_id","transaction_id","mime_type","size_bytes","image_blob","created_at","expires_at"];receiptStorageMissing=required.filter(x=>!actual.has(x));receiptStorageSchemaOk=receiptStorageMissing.length===0;receiptStorageConnected=true}else receiptStorageMissing=["receipt_images"]}catch{receiptStorageConnected=false}}
 const schemaOk=connected&&!missingTables.length&&!Object.keys(missingColumns).length&&receiptStorageConnected&&receiptStorageSchemaOk;
 return json({ok:schemaOk&&vars.DB,environment,schemaVersion:"0019_transaction_merchant_and_receipt_ai",database:{connected,schemaOk,missingTables,missingColumns},bindings:vars,storage:{receiptsConfigured:vars.RECEIPT_STORAGE,database:"separate-d1",schemaOk:receiptStorageSchemaOk,connected:receiptStorageConnected,missingColumns:receiptStorageMissing,maxImageBytes:204800,maxTotalBytes:419430400,maxImagesPerUserRolling30Days:10,retentionDays:30,cleanup:"on-upload"},ocr:{mode:env.AI?"workers-ai-with-local-fallback":"browser-local-fallback",model:"@cf/google/gemma-4-26b-a4b-it",aiConfigured:!!env.AI,languages:["fas","eng"]},build:{branch,commit:env.CF_PAGES_COMMIT_SHA||"unknown"}},schemaOk&&vars.DB?200:503);
}
