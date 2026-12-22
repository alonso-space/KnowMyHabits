import pool from "../database/pool.ts";
import type { TagInput, TransactionInput, WalletInput } from "../utils/walletValidators.ts";

const TRANSACTION_COLUMNS = "id_transaction, kind, amount::float8 AS amount, transaction_date, description";
const TAG_IDS = "ARRAY(SELECT tag_id FROM transaction_tags WHERE transaction_id = id_transaction ORDER BY tag_id) AS tag_ids";

// Todas las consultas llegan a los datos a través de wallets.user_id: nadie ve ni toca lo ajeno
async function listWallets(id_user: number) {
  const result = await pool.query(
    `SELECT w.id_wallet, w.name, w.currency,
            COALESCE(SUM(CASE t.kind WHEN 'income' THEN t.amount ELSE -t.amount END), 0)::float8 AS balance
     FROM wallets w LEFT JOIN transactions t ON t.wallet_id = w.id_wallet
     WHERE w.user_id = $1 GROUP BY w.id_wallet ORDER BY w.id_wallet`,
    [id_user],
  );
  return result.rows;
}

async function createWallet(id_user: number, input: WalletInput) {
  const result = await pool.query(
    "INSERT INTO wallets (user_id, name, currency) VALUES ($1, $2, $3) RETURNING id_wallet, name, currency, 0 AS balance",
    [id_user, input.name, input.currency],
  );
  return result.rows[0];
}

async function deleteWallet(id_wallet: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM wallets WHERE id_wallet = $1 AND user_id = $2", [id_wallet, id_user]);
  return (result.rowCount ?? 0) > 0;
}

async function listTags(id_user: number) {
  const result = await pool.query("SELECT id_tag, name, color FROM tags WHERE user_id = $1 ORDER BY name", [id_user]);
  return result.rows;
}

async function createTag(id_user: number, input: TagInput) {
  const result = await pool.query("INSERT INTO tags (user_id, name, color) VALUES ($1, $2, $3) RETURNING id_tag, name, color", [id_user, input.name, input.color]);
  return result.rows[0];
}

async function updateTag(id_tag: number, id_user: number, input: TagInput) {
  const result = await pool.query("UPDATE tags SET name = $3, color = $4 WHERE id_tag = $1 AND user_id = $2 RETURNING id_tag, name, color", [id_tag, id_user, input.name, input.color]);
  return result.rows[0] ?? null;
}

async function deleteTag(id_tag: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM tags WHERE id_tag = $1 AND user_id = $2", [id_tag, id_user]);
  return (result.rowCount ?? 0) > 0;
}

async function listTransactions(id_wallet: number, id_user: number) {
  const owned = await pool.query("SELECT 1 FROM wallets WHERE id_wallet = $1 AND user_id = $2", [id_wallet, id_user]);
  if (owned.rowCount === 0) return null;
  const result = await pool.query(
    `SELECT ${TRANSACTION_COLUMNS}, ${TAG_IDS} FROM transactions WHERE wallet_id = $1 ORDER BY transaction_date DESC, id_transaction DESC`,
    [id_wallet],
  );
  return result.rows;
}

// Una sola sentencia: se guardan el gasto y sus etiquetas, o nada.
// No inserta si la wallet o alguna etiqueta son de otra persona
async function createTransaction(id_wallet: number, id_user: number, input: TransactionInput) {
  const result = await pool.query(
    `WITH created AS (
       INSERT INTO transactions (wallet_id, kind, amount, transaction_date, description)
       SELECT id_wallet, $3, $4, $5, $6 FROM wallets WHERE id_wallet = $1 AND user_id = $2
         AND (SELECT count(*) FROM tags WHERE id_tag = ANY($7::int[]) AND user_id = $2) = cardinality($7::int[])
       RETURNING ${TRANSACTION_COLUMNS}
     ), linked AS (
       INSERT INTO transaction_tags (transaction_id, tag_id) SELECT id_transaction, unnest($7::int[]) FROM created
     )
     SELECT *, $7::int[] AS tag_ids FROM created`,
    [id_wallet, id_user, input.kind, input.amount, input.transaction_date, input.description, input.tag_ids],
  );
  return result.rows[0] ?? null;
}

async function deleteTransaction(id_transaction: number, id_wallet: number, id_user: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM transactions t USING wallets w
     WHERE t.id_transaction = $1 AND t.wallet_id = $2 AND w.id_wallet = t.wallet_id AND w.user_id = $3`,
    [id_transaction, id_wallet, id_user],
  );
  return (result.rowCount ?? 0) > 0;
}

export default { listWallets, createWallet, deleteWallet, listTags, createTag, updateTag, deleteTag, listTransactions, createTransaction, deleteTransaction };
