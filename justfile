default:
    @just --list

install:
    pnpm install --frozen-lockfile

dev:
    pnpm dev

build:
    pnpm build

test:
    pnpm test

e2e:
    pnpm e2e

check: test build e2e
