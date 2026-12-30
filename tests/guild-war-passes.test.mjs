import test from "node:test";
import assert from "node:assert/strict";
import {setImmediate as flush} from "node:timers/promises";
import {warPasses} from "../ro-survivors-frontend-2026-12-02/standalone-guild-war.js";

function fixture(t,skills={recall:true}){
  const clock=t.mock.timers;
  clock.enable({apis:["setTimeout","Date"]});
  const requests=[],messages=[],errors=[],busy=[];
  const passes=warPasses({
    ticket(){
      const request=Promise.withResolvers();
      requests.push(request);
      return request.promise;
    },
    send:message=>messages.push(JSON.parse(JSON.stringify(message))),
    pending:id=>busy.push(id),
    failed:reason=>errors.push(reason),
  },skills);
  t.after(()=>passes.close());
  const ack=skills=>passes.receive({t:"skills",ack:true,skills});
  return {clock,requests,messages,errors,busy,passes,ack};
}

test("recall takes the prepared pass once, waits for the server and stops preparing after use",async t=>{
  const {passes,clock,requests,messages,busy,ack}=fixture(t);
  requests[0].resolve("first");
  await flush();
  assert.deepEqual(messages,[]);
  passes.cast("recall");
  passes.cast("recall");
  await flush();
  assert.equal(requests.length,1);
  assert.deepEqual(messages,[{t:"skill",skill:"recall",token:"first"}]);
  passes.receive({t:"skills",skills:{recall:false}});
  assert.deepEqual(busy,["recall"]);
  ack({recall:false});
  assert.deepEqual(busy,["recall",null]);
  clock.tick(19999);
  assert.equal(requests.length,1);
  clock.tick(1);
  await flush();
  requests[1].resolve("renew");
  await flush();
  assert.deepEqual(messages[1],{t:"renew",token:"renew"});
});

test("renewal spends the refreshed pass and a click during redemption waits for its own fresh pass",async t=>{
  const {passes,clock,requests,messages,busy,ack}=fixture(t);
  requests[0].resolve("first");
  await flush();
  clock.tick(10000);
  requests[1].resolve("second");
  await flush();
  clock.tick(10000);
  await flush();
  assert.deepEqual(messages,[{t:"renew",token:"second"}]);
  passes.cast("recall");
  passes.cast("recall");
  passes.receive({t:"skills",skills:{recall:true}});
  await flush();
  assert.equal(requests.length,2);
  ack({recall:true});
  await flush();
  requests[2].resolve("third");
  await flush();
  assert.deepEqual(messages[1],{t:"skill",skill:"recall",token:"third"});
  assert.deepEqual(busy,["recall"]);
  ack({recall:false});
  assert.deepEqual(busy,["recall",null]);
});

test("a click can use an in-flight renewal before it has been sent",async t=>{
  const {passes,clock,requests,messages}=fixture(t);
  requests[0].resolve("first");
  await flush();
  clock.tick(10000);
  clock.tick(10000);
  passes.cast("recall");
  requests[1].resolve("second");
  await flush();
  assert.equal(requests.length,2);
  assert.deepEqual(messages,[{t:"skill",skill:"recall",token:"second"}]);
});

test("no speculative requests without recall, no queued cast after revocation",async t=>{
  const {passes,clock,requests,messages,busy,ack}=fixture(t,{});
  assert.equal(requests.length,0);
  clock.tick(20000);
  await flush();
  requests[0].resolve("renew");
  await flush();
  ack({recall:true});
  requests[1].resolve("first");
  await flush();
  clock.tick(10000);
  requests[2].resolve("second");
  await flush();
  clock.tick(10000);
  await flush();
  passes.cast("recall");
  ack({});
  await flush();
  assert.deepEqual(busy,["recall",null]);
  assert.equal(requests.length,3);
  assert.deepEqual(messages.map(m=>m.t),["renew","renew"]);
});

test("a late or failed preparation is discarded and disconnect cancels any pending cast",async t=>{
  const {passes,clock,requests,messages,errors}=fixture(t);
  clock.tick(10000);
  assert.equal(requests.length,1,"never issue two passes at once");
  clock.tick(5500);
  passes.cast("recall");
  requests[0].resolve("expired");
  await flush();
  assert.equal(requests.length,2);
  passes.close();
  requests[1].resolve("too late");
  clock.tick(60000);
  await flush();
  assert.deepEqual(messages,[]);
  assert.deepEqual(errors,[]);
  assert.equal(requests.length,2);
});

test("a background failure is harmless, a missing membership still fails closed",async t=>{
  const {passes,requests,messages,errors}=fixture(t);
  requests[0].reject(new Error("timeout"));
  await flush();
  assert.deepEqual(errors,[]);
  passes.cast("recall");
  await flush();
  requests[1].resolve(null);
  await flush();
  assert.deepEqual(messages,[]);
  assert.deepEqual(errors,["membership"]);
});
