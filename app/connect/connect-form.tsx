"use client";

import { useActionState, useState } from "react";
import { createAssistantToken } from "@/app/actions";
import { SubmitButton } from "@/components/form";

export function ConnectForm({ address }: { address: string }) {
  const [{ token }, action, pending] = useActionState(createAssistantToken, {});
  const header = `Authorization: Bearer ${token}`;

  return (
    <div className="space-y-7 pt-6">
      <p>
        Claude Code, Cursor and other assistants that support MCP can order for
        you. They follow your diet and allergies too, and can&apos;t place an
        order without previewing it first.
      </p>
      <Copyable label="Server address" text={address} />
      {token ? (
        <>
          <Copyable label="Your token" text={token} />
          <p className="text-muted">
            Copy it now, because it won&apos;t be shown again. Anyone who has it
            can order as you.
          </p>
          <Copyable
            label="For Claude Code, run this in a terminal"
            text={`claude mcp add --transport http twiggy-genie ${address} --header "${header}"`}
          />
          <Copyable
            label="For Cursor, add this to mcp.json"
            text={JSON.stringify(
              {
                mcpServers: {
                  "twiggy-genie": {
                    url: address,
                    headers: { Authorization: `Bearer ${token}` },
                  },
                },
              },
              null,
              2,
            )}
          />
        </>
      ) : (
        <form action={action} className="space-y-3">
          <p className="text-muted">
            The assistant signs in with a token. A new one lasts 45 days and
            replaces any you made before.
          </p>
          <SubmitButton pending={pending}>Create a token</SubmitButton>
        </form>
      )}
    </div>
  );
}

function Copyable({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-muted">{label}</span>
        <button
          onClick={copy}
          className="cursor-pointer text-sm font-semibold text-warning hover:underline"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-1 rounded-xl bg-page px-4 py-3 font-mono text-sm break-all whitespace-pre-wrap">
        {text}
      </pre>
    </div>
  );
}
