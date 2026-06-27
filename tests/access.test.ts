import { describe, it, expect } from "vitest";
import { resolveRole, canEdit, canComment, canManage, type AccessInput } from "@/lib/access";

const OWNER = "user-owner";
const EDITOR = "user-editor";
const COMMENTER = "user-commenter";
const VIEWER = "user-viewer";
const STRANGER = "user-stranger";

const doc: AccessInput = {
  ownerId: OWNER,
  shares: [
    { userId: EDITOR, role: "EDITOR" },
    { userId: COMMENTER, role: "COMMENTER" },
    { userId: VIEWER, role: "VIEWER" },
  ],
};

describe("resolveRole", () => {
  it("returns 'owner' for the document owner", () => {
    expect(resolveRole(OWNER, doc)).toBe("owner");
  });

  it("maps each share role to the matching access role", () => {
    expect(resolveRole(EDITOR, doc)).toBe("editor");
    expect(resolveRole(COMMENTER, doc)).toBe("commenter");
    expect(resolveRole(VIEWER, doc)).toBe("viewer");
  });

  it("returns null for a user with no access", () => {
    expect(resolveRole(STRANGER, doc)).toBeNull();
  });

  it("prefers ownership even if the owner is also listed in shares", () => {
    const weird: AccessInput = { ownerId: OWNER, shares: [{ userId: OWNER, role: "VIEWER" }] };
    expect(resolveRole(OWNER, weird)).toBe("owner");
  });
});

describe("capability helpers", () => {
  it("canEdit is true only for owner and editor", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canEdit("commenter")).toBe(false);
    expect(canEdit("viewer")).toBe(false);
    expect(canEdit(null)).toBe(false);
  });

  it("canComment is true for owner, editor, and commenter", () => {
    expect(canComment("owner")).toBe(true);
    expect(canComment("editor")).toBe(true);
    expect(canComment("commenter")).toBe(true);
    expect(canComment("viewer")).toBe(false);
    expect(canComment(null)).toBe(false);
  });

  it("canManage (delete + sharing) is true only for the owner", () => {
    expect(canManage("owner")).toBe(true);
    expect(canManage("editor")).toBe(false);
    expect(canManage("commenter")).toBe(false);
    expect(canManage("viewer")).toBe(false);
    expect(canManage(null)).toBe(false);
  });
});
