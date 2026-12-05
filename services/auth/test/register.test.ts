

import { createApp, type UserStore } from "../src/app.js";
import request from "supertest";
import {  describe, it, expect, vi } from "vitest";
import type { NewUser } from "../src/users.js";

const validUser = { email:"mona@example.com", name: "Mona", password: "correct horse battery staple" };

function fakeUsers(result: boolean) {
 return { createUser: vi.fn(async (_user: NewUser) => result) } satisfies UserStore;
}

describe("POST /api/auth/register", () =>  {

    it("answers 202 with no body for a new email", async () => {
        const users = fakeUsers(true);
        const res = await request(createApp({ users })).post("/api/auth/register").send(validUser);

        expect(res.status).toBe(202);
        expect(res.text).toBe("");
        expect(users.createUser).toHaveBeenCalledOnce();
    });

    it("stores an argon2id hash, never the password", async () => {
        const users = fakeUsers(true);
        await request(createApp({ users })).post("/api/auth/register").send(validUser);
        const saved = users.createUser.mock.calls[0]![0];

        expect(JSON.stringify(saved)).not.toContain(validUser.password);
        expect(saved.passwordHash.startsWith("$argon2id$")).toBe(true);

    });

    it("answers the same way for an email that is already taken", async () => {
        const fresh = await request(createApp({ users: fakeUsers(true) })).post("/api/auth/register").send(validUser);
        const taken = await request(createApp({ users: fakeUsers(false) })).post("/api/auth/register").send(validUser);

        expect(taken.status).toBe(fresh.status);
        expect(taken.text).toBe(fresh.text);
    });

    it("never reaches the store when the body is invalid", async () => {
        const users = fakeUsers(true);
        const res = await request(createApp({ users })).post("/api/auth/register").send({ ...validUser, role: "admin" });
        expect(res.status).toBe(400);
        expect(users.createUser).not.toHaveBeenCalled();
    });

    it("hides database errors behind a generic 500", async () => {
        const users = { createUser: vi.fn(async () => { throw new Error("connection refused at 10.0.0.5"); }) } satisfies UserStore;
        const res = await request(createApp({ users })).post("/api/auth/register").send(validUser);
        expect(res.body).toEqual({ error: { code: "internal_error", message: "Internal server error" } });
        expect(res.status).toBe(500);
        expect(users.createUser).toHaveBeenCalledOnce();
    });
});
