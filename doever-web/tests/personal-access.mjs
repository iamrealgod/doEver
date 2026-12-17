import test from "node:test";
import assert from "node:assert/strict";
import {
  currentAccess,
  invalidateAccess,
  setPersonalCode,
} from "../src/hooks/usePersonalAccess.ts";

test("登录后跨工具复用，退出使旧账号状态失效", () => {
  const before = currentAccess();
  assert.equal(before.code, "");
  setPersonalCode("  test-person  ");
  const session = currentAccess();
  assert.equal(session.code, "test-person");
  setPersonalCode("test-person");
  assert.equal(currentAccess(), session);
  setPersonalCode("");
  assert.equal(currentAccess().code, "");
  assert.ok(currentAccess().revision > before.revision);
});

test("旧请求的拒绝响应不能清除新账号", () => {
  setPersonalCode("previous");
  const previous = currentAccess();
  setPersonalCode("current");
  invalidateAccess(previous.code);
  assert.equal(currentAccess().code, "current");
  assert.ok(currentAccess().revision > previous.revision);
  invalidateAccess("current");
  assert.equal(currentAccess().code, "");
});
