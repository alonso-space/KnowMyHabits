import assert from "node:assert/strict";
import { test } from "node:test";
import { canBan, canDelete, canManageRoles, canUnban } from "./permissions.ts";
import type { Actor, Target } from "./permissions.ts";

const owner: Actor = { id_user: 1, role: "owner", trusted: false };
const admin: Actor = { id_user: 2, role: "admin", trusted: false };
const trustedAdmin: Actor = { id_user: 3, role: "admin", trusted: true };
const trustedMember: Actor = { id_user: 4, role: "member", trusted: true };
const member: Target = { id_user: 10, role: "member", banned: false, banned_by_owner: false };
const bannedMember: Target = { ...member, banned: true };
const otherAdmin: Target = { id_user: 11, role: "admin", banned: true, banned_by_owner: false };
const ownerTarget: Target = { id_user: 1, role: "owner", banned: false, banned_by_owner: false };

test("nadie puede actuar sobre el owner ni sobre sí mismo", () => {
  for (const actor of [owner, admin, trustedAdmin]) {
    const self: Target = { id_user: actor.id_user, role: actor.role, banned: true, banned_by_owner: false };
    for (const target of [ownerTarget, self]) {
      assert.equal(canBan(actor, target), false);
      assert.equal(canDelete(actor, target), false);
      assert.equal(canManageRoles(actor, target), false);
    }
  }
});

test("un admin banea members pero no admins", () => {
  assert.equal(canBan(admin, member), true);
  assert.equal(canBan(admin, otherAdmin), false);
});

test("un admin trusted solo borra members baneados", () => {
  assert.equal(canDelete(admin, bannedMember), false);
  assert.equal(canDelete(trustedAdmin, member), false);
  assert.equal(canDelete(trustedAdmin, bannedMember), true);
  assert.equal(canDelete(trustedAdmin, otherAdmin), false);
});

test("un member no modera aunque sea trusted", () => {
  assert.equal(canBan(trustedMember, member), false);
  assert.equal(canDelete(trustedMember, bannedMember), false);
});

test("solo el owner asigna roles", () => {
  assert.equal(canManageRoles(owner, member), true);
  assert.equal(canManageRoles(trustedAdmin, member), false);
});

test("un baneo del owner solo lo levanta el owner", () => {
  const bannedByOwner: Target = { ...bannedMember, banned_by_owner: true };
  assert.equal(canUnban(admin, bannedByOwner), false);
  assert.equal(canUnban(trustedAdmin, bannedByOwner), false);
  assert.equal(canUnban(owner, bannedByOwner), true);
  assert.equal(canUnban(admin, bannedMember), true);
});
