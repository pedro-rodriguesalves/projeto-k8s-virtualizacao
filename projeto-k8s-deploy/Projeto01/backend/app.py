import os
import time
import psycopg2
from psycopg2.extras import RealDictCursor
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

def get_db_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "mensagens_db"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", "postgres")
    )

def init_db():
    for attempt in range(10):
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            cur.execute("""
                CREATE TABLE IF NOT EXISTS mensagens (
                    id SERIAL PRIMARY KEY,
                    autor VARCHAR(100) NOT NULL,
                    texto TEXT NOT NULL,
                    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            conn.commit()
            cur.close()
            conn.close()
            print("Tabela 'mensagens' verificada/criada com sucesso.")
            return
        except Exception as e:
            print(f"Aguardando banco de dados ({attempt + 1}/10): {e}")
            time.sleep(2)

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200

@app.route("/api/mensagens", methods=["GET"])
def listar_mensagens():
    conn = get_db_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT id, autor, texto, criado_em FROM mensagens ORDER BY id DESC;")
    rows = cur.fetchall()
    cur.close()
    conn.close()
    return jsonify(rows), 200

@app.route("/api/mensagens", methods=["POST"])
def criar_mensagem():
    dados = request.get_json() or {}
    autor = dados.get("autor", "").strip()
    texto = dados.get("texto", "").strip()

    if not autor or not texto:
        return jsonify({"erro": "Campos 'autor' e 'texto' são obrigatórios."}), 400

    conn = get_db_connection()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        "INSERT INTO mensagens (autor, texto) VALUES (%s, %s) RETURNING id, autor, texto, criado_em;",
        (autor, texto)
    )
    nova = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    return jsonify(nova), 201

if __name__ == "__main__":
    init_db()
    api_host = os.getenv("API_HOST", "0.0.0.0")
    api_port = int(os.getenv("API_PORT", "5000"))
    app.run(host=api_host, port=api_port)
