import { ok } from "@/lib/api/response";
import { badRequest } from "@/lib/api/errors";
import { withPortfolio } from "@/lib/api/guard";
import { deleteTransaction, updateTransaction } from "@/lib/services/transaction-management.service";

function parseId(raw: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw badRequest("Invalid transaction id");
  return value;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Authenticate/authorize before reading the id or the body.
  return withPortfolio(request, async ({ portfolioId }) => {
    const { id } = await params;
    const transactionId = parseId(id);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw badRequest("Invalid JSON body");
    }
    return ok(await updateTransaction(portfolioId, transactionId, body));
  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPortfolio(request, async ({ portfolioId }) => {
    const { id } = await params;
    const transactionId = parseId(id);
    return ok(await deleteTransaction(portfolioId, transactionId));
  });
}
