import sqlite3
import json
import random
from datetime import datetime

def add_10_orders():
    conn = sqlite3.connect('database.db')
    cursor = conn.cursor()

    # Obtener productos y clientes para referenciar
    cursor.execute("SELECT id, precio FROM productos")
    productos = cursor.fetchall()
    cursor.execute("SELECT id FROM clientes")
    clientes = cursor.fetchall()
    cursor.execute("SELECT id, precio FROM ingredientes")
    ingredientes = cursor.fetchall()

    if not productos or not clientes:
        print("Error: No hay productos o clientes en la base de datos.")
        return

    pedidos_nuevos = []
    estados = ['nuevo', 'preparando', 'enviado', 'entregado', 'cancelado']
    tipos = ['domicilio', 'recoger']
    ahora = datetime.now()

    for i in range(10):
        cliente_id = random.choice(clientes)[0]
        tipo = random.choice(tipos)
        estado = random.choice(estados)
        fecha_str = ahora.strftime("%Y-%m-%d %H:%M")
        
        num_items = random.randint(1, 3)
        items = []
        total = 0
        for _ in range(num_items):
            p = random.choice(productos)
            cant = random.randint(1, 2)
            
            # Personalización aleatoria
            ings_sel = []
            extra = 0
            if p[0] <= 6 and random.random() > 0.5:
                num_ings = random.randint(1, 2)
                for _ in range(num_ings):
                    ing = random.choice(ingredientes)
                    ings_sel.append(ing[0])
                    extra += ing[1]
            
            items.append({"prod": p[0], "cant": cant, "ingredientes": ings_sel})
            total += (p[1] + extra) * cant
        
        pedidos_nuevos.append((cliente_id, json.dumps(items), tipo, estado, fecha_str, round(total, 2), 'Pedido aleatorio ' + str(i+1)))

    cursor.executemany("""
        INSERT INTO pedidos (clienteId, items, tipo, estado, fecha, total, notas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, pedidos_nuevos)

    conn.commit()
    conn.close()
    print("Se han añadido 10 pedidos aleatorios correctamente.")

if __name__ == "__main__":
    add_10_orders()
