import { after, beforeEach, test, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";


const dir = mkdtempSync(join(tmpdir(), "cms-kiosk-"));
const filename = join(dir, "agent.db");
let db;
let reply;
const server = createServer(async (req,res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const result = reply(req.url, body && JSON.parse(body));
  if (!result) return req.socket.destroy();
  res.writeHead(result.status || 200, {"Content-Type":"application/json"});
  res.end(JSON.stringify(result.data || {}));
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
const request = async (method,url,data) => {
  const response = await fetch("http://127.0.0.1:" + server.address().port + url, {
    method, body: data && JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error("Central error"), { response: {status:response.status, data:result} });
  return {data:result};
};
const mockDependency = (path, {exports}) => mock.module(path, Number(process.versions.node.split(".")[0]) < 25 ? {namedExports:exports} : {exports});
mockDependency("../src/modules/sync/sync.client.js",{exports:{centralClient:{
  post:(url,data)=>request("POST",url,data), get:url=>request("GET",url)
}}});
mockDependency("../src/config/env.js",{exports:{env:{DB_PATH:filename,NODE_ENV:"test",KIOSK_CODE:"QA",CANTEEN_ID:1,KIOSK_ID:1}}});
mockDependency("../src/utils/logger.js",{exports:{logger:{warn(){},info(){},error(){},debug(){}}}});
mockDependency("../src/utils/dateTime.js",{exports:{getTodayIST:()=>"2026-12-16"}});
mockDependency("../src/modules/kiosk/kiosk.service.js",{exports:{invalidateMenuCache(){}}});
const {getDb,closeDb}=await import("../src/db/sqlite.js");
const {initializeDatabase}=await import("../scripts/init-db.js");
const serving=await import("../src/modules/serving/serving.service.js");
const booking=await import("../src/modules/booking/booking.service.js");
const sync=await import("../src/modules/sync/sync.service.js");
const repository=await import("../src/modules/sync/sync.repository.js");
const kioskRepo=await import("../src/modules/kiosk/kiosk.repository.js");
const snapshot={
 customers:[{ELIGIBILITYKNOWN:1,CUSTOMERID:1,LOGINID:"QA1",DISPNAME:"QA",CTYPECODE:"VIS"}],
 wallets:[{CUSTOMERID:1,BALANCE:100}],
 daySlots:[1,2,3].map(id=>({DAYSLOTID:id,CANTEENID:1,SERVICEID:id,SERVNAME:"Slot "+id,
    SERVICEDATE:id===3?"2026-12-17":"2026-12-16",STARTTIME:"00:00",ENDTIME:"23:59"})),
 menuItems:[1,2,3].map(id=>({DAYMENUID:id,DAYSLOTID:id,MENUITEMID:id,ITEMNAME:"Food",RATE:35,MAXQTY:2})),
 itemPrices:[1,2,3].map(id=>({DAYMENUID:id,MENUITEMID:id,CTYPECODE:"VIS",PRICE:25})),
 todayBookings:[1,2].map(id=>({bookId:id,bookNo:"B"+id,customerId:1,loginId:"QA1",serviceId:id,daySlotId:id,ctypeCode:"VIS",totalAmount:25})),
 todayBookItems:[{bookItemId:1,bookId:1,menuItemId:1,itemName:"Food",qty:1,rate:25}]
};
const order={CUSTOMERID:1,SERVICEID:3,SERVICEDATE:"2026-12-17",ITEMS:[{dayMenuId:3,menuItemId:3,qty:1}]};
const value=q=>Object.values(db.prepare(q).get())[0];
const count=()=>value("select count(*) from outbox_serving_events");
const balance=()=>value("select balance from cached_wallets");
beforeEach(()=>{
 closeDb();rmSync(filename,{force:true});db=getDb();
 db.exec(readFileSync(new URL("../src/db/schema.sql",import.meta.url),"utf8"));
 db.exec("pragma foreign_keys=on");repository.upsertDownlinkSnapshot(snapshot);reply=()=>null;
});
after(async()=>{closeDb();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true});});
test("01 central denials never write serving events",async()=>{
 for(const status of [400,401,403,404,409]){
  reply=()=>({status});await assert.rejects(serving.serveBooking(1,1,"staff",5),{statusCode:status});
  assert.equal(count(),0);
 }
});
test("02/03 concurrent booking and wallet recovery",async()=>{
 const results=await Promise.allSettled([booking.bookNextDay(order),booking.bookNextDay(order)]);
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 assert.equal(balance(),75);await sync.pushOutboxBatch();repository.upsertDownlinkSnapshot(snapshot);
 assert.equal(balance(),75);
 reply=(_,b)=>({data:{results:b.items.map(i=>({offlineUuid:i.offlineUuid,status:"REJECTED"}))}});
 db.prepare("update outbox_bookings set next_attempt_at=0").run();
 await sync.pushOutboxBatch();assert.equal(balance(),100);
});
test("04 serving and cancellation roll back on failed outbox insert",async()=>{
 db.exec("CREATE TRIGGER write_fault BEFORE INSERT ON outbox_serving_events BEGIN SELECT RAISE(ABORT,'disk fault'); END");
 await assert.rejects(serving.serveBooking(1,1,"staff",5),/disk fault/);
 await assert.rejects(serving.cancelCounterBooking(1,"QA","staff",5),/disk fault/);
 assert.equal(value("select status_code from cached_today_bookings where book_id=1"),"CRT");assert.equal(balance(),100);
});
test("05/06/08 selected slot and valid transitions survive refresh",async()=>{
 assert.equal((await serving.resolveServingBooking("QA1",1,1,1,"staff")).HEADER.BOOKID,1);
 await serving.serveBooking(1,1,"staff",5);repository.upsertDownlinkSnapshot(snapshot);
 await assert.rejects(serving.serveBooking(1,1,"staff",5));await assert.rejects(serving.serveBooking(99,1,"staff",5));
 assert.equal(count(),1);
});
test("07 snapshot deletes bookings and items together",()=>{
 repository.upsertDownlinkSnapshot({...snapshot,todayBookings:[],todayBookItems:[]});
 assert.equal(value("select count(*) from cached_today_bookings"),0);
});
test("10/11 today's walk-in tier and stale menu",async()=>{
 const menu=await serving.getWalkinMenu(1,"VIS","staff");
 assert.deepEqual(menu.map(i=>i.dayMenuId).sort(),[1,2]);assert.equal(menu[0].price,25);
 await assert.rejects(booking.bookNextDay({...order,ITEMS:[{dayMenuId:77,menuItemId:77,qty:1}]}));
});
test("09/12 partial reply and terminal rejection",async()=>{
 await serving.serveBooking(1,1,"staff",5);await serving.serveBooking(2,1,"staff",5);
 reply=(_,b)=>({data:{results:[{eventUuid:b.events[0].eventUuid,status:"REJECTED"}]}});
 await sync.pushServingEventsBatch();
 assert.equal(value("select count(*) from outbox_serving_events where sync_status='REJECTED'"),1);
 assert.equal(value("select count(*) from outbox_serving_events where sync_status='SYNCING'"),0);
}); 
test("a committed debit with a lost acknowledgement is not deducted again", async () => {
  await booking.bookNextDay(order);
  repository.upsertDownlinkSnapshot({...snapshot, wallets:[{CUSTOMERID:1,BALANCE:75}]});
  assert.equal(balance(),75);
});
test("unverified or expired eligibility prevents offline transactions", async () => {
  for (const eligibility of [{ELIGIBILITYKNOWN:0}, {UNTILDAY:"20261215"}]) {
    repository.upsertDownlinkSnapshot({...snapshot, customers:[{...snapshot.customers[0], ...eligibility}]});
    await assert.rejects(booking.bookNextDay(order), /eligibility/);
    await assert.rejects(serving.serveBooking(1,1,"staff",5), /eligibility/);
    assert.equal(count(),0);
    assert.equal(balance(),100);
  }
});
test("self-service cancellation rolls back on a queue fault", async () => {
  db.exec("CREATE TRIGGER write_fault BEFORE INSERT ON outbox_serving_events BEGIN SELECT RAISE(ABORT,'disk fault'); END");
  await assert.rejects(booking.cancelBooking({BOOKINGID:1,CUSTOMERID:1}), /disk fault/);
  assert.equal(value("select status_code from cached_today_bookings where book_id=1"),"CRT");
  assert.equal(balance(),100);
});
test("09 recovers interrupted claims after reopening the database",async()=>{
  await booking.bookNextDay(order);
  await serving.serveBooking(1,1,"staff",5);
  db.exec("UPDATE outbox_bookings SET sync_status='SYNCING'; UPDATE outbox_serving_events SET sync_status='SYNCING'");
  closeDb(); initializeDatabase(); db=getDb();
  assert.equal(repository.getPendingOutboxChunk().length,1);
  assert.equal(repository.getPendingServingEventsChunk().length,1);
});
test("BUG-01 walkin serve rejects central 400/409 and employee 404 falls through to visitor lookup",async()=>{
  const walkinPayload={customerId:1,canteenId:1,serviceId:1,items:[{dayMenuId:1,qty:1}]};
  for(const status of [400,409]){
    reply=()=>({status,data:{message:"Central rejected walkin"}});
    await assert.rejects(serving.serveWalkinOrder(walkinPayload,"staff",5),{statusCode:status,message:"Central rejected walkin"});
    assert.equal(count(),0);
    assert.equal(balance(),100);
  }
  reply=(url)=>url==="/walkin/employee-lookup"?{status:404}:{data:{DATA:{CUSTOMERID:9,DISPNAME:"Visitor",CTYPECODE:"VIS",WALLETBALANCE:50}}};
  const visitor=await serving.lookupWalkinCustomer("VIS9","staff");
  assert.equal(visitor.customerId,9);
  assert.equal(visitor.ctypeCode,"VIS");
});
test("BUG-03 live wallet cache upsert preserves unsettled outbox deductions on later rejection",async()=>{
  await booking.bookNextDay(order);
  assert.equal(balance(),75);
  await sync.pushOutboxBatch();
  kioskRepo.upsertWalletCache(1,{balance:100,statusId:10});
  assert.equal(balance(),75);
  reply=(_,b)=>({data:{results:b.items.map(i=>({offlineUuid:i.offlineUuid,status:"REJECTED"}))}});
  db.prepare("update outbox_bookings set next_attempt_at=0").run();
  await sync.pushOutboxBatch();
  assert.equal(balance(),100);
});
test("walkin lookup surfaces unregistered permanent and expired contract errors", async () => {
  for (const message of ["Not registered, log in to the portal once", "Contract expired"]) {
    reply = (url) =>
      url.startsWith("/walkin/employee-lookup")
        ? { status: 400, data: { MESSAGE: message } }
        : { data: { DATA: [] } };
    await assert.rejects(serving.lookupWalkinCustomer("TEST001", "staff"), {
      statusCode: 400,
      message,
    });
  }

  reply = () => null;
  repository.upsertDownlinkSnapshot({
    ...snapshot,
    customers: [{ ELIGIBILITYKNOWN: 1, CUSTOMERID: 2, LOGINID: "C000001", DISPNAME: "Expired Contractor", CTYPECODE: "CNT", UNTILDAY: "20261215" }],
    wallets: [{ CUSTOMERID: 2, BALANCE: 50 }],
  });
  await assert.rejects(serving.lookupWalkinCustomer("C000001", "staff"), {
    statusCode: 400,
    message: "Contract expired",
  });
});
test("BUG-03 deleted wallet cache with pending booking does not wipe balance to zero on snapshot",async()=>{
  await booking.bookNextDay(order);
  assert.equal(balance(),75);
  await serving.cancelCounterBooking(1,"QA","staff",5);
  reply=(_,b)=>({data:{results:[{eventUuid:b.events[0].eventUuid,status:"REJECTED"}]}});
  await sync.pushServingEventsBatch();
  assert.equal(value("select count(*) from cached_wallets where customer_id=1"),0);
  repository.upsertDownlinkSnapshot(snapshot);
  assert.equal(balance(),75);
  reply=(_,b)=>({data:{results:b.items.map(i=>({offlineUuid:i.offlineUuid,status:"REJECTED"}))}});
  db.prepare("update outbox_bookings set next_attempt_at=0").run();
  await sync.pushOutboxBatch();
  assert.equal(balance(),100);
});
test("walkin lookup surfaces unregistered permanent and expired contract errors", async () => {
  for (const message of ["Not registered, log in to the portal once", "Contract expired"]) {
    reply = (url) =>
      url.startsWith("/walkin/employee-lookup")
        ? { status: 400, data: { MESSAGE: message } }
        : { data: { DATA: [] } };
    await assert.rejects(serving.lookupWalkinCustomer("TEST001", "staff"), {
      statusCode: 400,
      message,
    });
  }

  reply = () => null;
  repository.upsertDownlinkSnapshot({
    ...snapshot,
    customers: [{ ELIGIBILITYKNOWN: 1, CUSTOMERID: 2, LOGINID: "C000001", DISPNAME: "Expired Contractor", CTYPECODE: "CNT", UNTILDAY: "20261215" }],
    wallets: [{ CUSTOMERID: 2, BALANCE: 50 }],
  });
  await assert.rejects(serving.lookupWalkinCustomer("C000001", "staff"), {
    statusCode: 400,
    message: "Contract expired",
  });
});