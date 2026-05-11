from flask import Flask, render_template, request, jsonify
import sqlite3
import json

app = Flask(__name__)

DATABASE = "database.db"

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

@app.route("/")
def index():
    return render_template("index.html")

# --- PEDIDOS ---
@app.route("/pedidos", methods=["GET"])
def obtener_pedidos():
    conn = get_db()
    pedidos = conn.execute("SELECT * FROM pedidos").fetchall()
    conn.close()
    
    result = []
    for p in pedidos:
        d = dict(p)
        if d['items']:
            d['items'] = json.loads(d['items'])
        result.append(d)
    return jsonify(result)

@app.route("/pedido", methods=["POST"])
def crear_pedido():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO pedidos(clienteId, items, tipo, estado, fecha, total, notas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (
        data.get("clienteId"),
        json.dumps(data.get("items")),
        data.get("tipo"),
        data.get("estado", "nuevo"),
        data.get("fecha"),
        data.get("total"),
        data.get("notas")
    ))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return jsonify({"mensaje": "Pedido creado", "id": new_id}), 201

@app.route("/pedido/<int:id>", methods=["PUT"])
def actualizar_pedido(id):
    data = request.json
    conn = get_db()
    conn.execute("""
        UPDATE pedidos 
        SET clienteId = ?, items = ?, tipo = ?, estado = ?, total = ?, notas = ?
        WHERE id = ?
    """, (
        data.get("clienteId"),
        json.dumps(data.get("items")),
        data.get("tipo"),
        data.get("estado"),
        data.get("total"),
        data.get("notas"),
        id
    ))
    conn.commit()
    conn.close()
    return jsonify({"mensaje": "Pedido actualizado"})

@app.route("/pedido/<int:id>", methods=["DELETE"])
def eliminar_pedido(id):
    conn = get_db()
    conn.execute("DELETE FROM pedidos WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    return jsonify({"mensaje": "Pedido eliminado"})

# --- CLIENTES ---
@app.route("/clientes", methods=["GET"])
def obtener_clientes():
    conn = get_db()
    clientes = conn.execute("SELECT * FROM clientes").fetchall()
    conn.close()
    return jsonify([dict(c) for c in clientes])

@app.route("/cliente", methods=["POST"])
def crear_cliente():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO clientes (nombre, telefono, direccion) VALUES (?, ?, ?)", 
                   (data["nombre"], data["telefono"], data["direccion"]))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return jsonify({"mensaje": "Cliente creado", "id": new_id}), 201

@app.route("/cliente/<int:id>", methods=["DELETE"])
def eliminar_cliente(id):
    conn = get_db()
    conn.execute("DELETE FROM clientes WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    return jsonify({"mensaje": "Cliente eliminado"})

# --- EMPLEADOS ---
@app.route("/empleados", methods=["GET"])
def obtener_empleados():
    conn = get_db()
    empleados = conn.execute("SELECT * FROM empleados").fetchall()
    conn.close()
    return jsonify([dict(e) for e in empleados])

@app.route("/empleado", methods=["POST"])
def crear_empleado():
    data = request.json
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO empleados (nombre, usuario, rol) VALUES (?, ?, ?)", 
                   (data["nombre"], data["usuario"], data["rol"]))
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return jsonify({"mensaje": "Empleado creado", "id": new_id}), 201

@app.route("/empleado/<int:id>", methods=["DELETE"])
def eliminar_empleado(id):
    conn = get_db()
    conn.execute("DELETE FROM empleados WHERE id = ?", (id,))
    conn.commit()
    conn.close()
    return jsonify({"mensaje": "Empleado eliminado"})

# --- PRODUCTOS ---
@app.route("/productos", methods=["GET"])
def obtener_productos():
    conn = get_db()
    productos = conn.execute("SELECT * FROM productos").fetchall()
    conn.close()
    return jsonify([dict(p) for p in productos])

# --- INGREDIENTES ---
@app.route("/ingredientes", methods=["GET"])
def obtener_ingredientes():
    conn = get_db()
    ingredientes = conn.execute("SELECT * FROM ingredientes").fetchall()
    conn.close()
    return jsonify([dict(i) for i in ingredientes])

if __name__ == "__main__":
    app.run(debug=True)