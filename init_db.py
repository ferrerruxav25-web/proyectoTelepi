import sqlite3
import json
import random
from datetime import datetime, timedelta

def init_db():
    conn = sqlite3.connect('database.db')
    cursor = conn.cursor()

    cursor.execute("DROP TABLE IF EXISTS pedidos")
    cursor.execute("DROP TABLE IF EXISTS clientes")
    cursor.execute("DROP TABLE IF EXISTS empleados")
    cursor.execute("DROP TABLE IF EXISTS productos")
    cursor.execute("DROP TABLE IF EXISTS ingredientes")

    cursor.execute('''CREATE TABLE clientes (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, telefono TEXT, direccion TEXT)''')
    cursor.execute('''CREATE TABLE empleados (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, usuario TEXT UNIQUE, rol TEXT)''')
    cursor.execute('''CREATE TABLE productos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, precio REAL)''')
    cursor.execute('''CREATE TABLE ingredientes (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, precio REAL)''')
    cursor.execute('''CREATE TABLE pedidos (id INTEGER PRIMARY KEY AUTOINCREMENT, clienteId INTEGER, items TEXT, tipo TEXT, estado TEXT, fecha TEXT, total REAL, notas TEXT, FOREIGN KEY (clienteId) REFERENCES clientes (id))''')

    # Productos
    productos_lista = [
        ('Pizza Margarita', 8.90), ('Pizza Barbacoa', 11.50), ('Pizza 4 Quesos', 10.90),
        ('Pizza Pepperoni', 11.90), ('Pizza Vegetal', 10.50), ('Pizza Carbonara', 12.50),
        ('Bebida 33cl', 1.80), ('Entrante', 4.50), ('Helado Tarrina', 3.50), ('Pan de Ajo', 3.00)
    ]
    cursor.executemany("INSERT INTO productos (nombre, precio) VALUES (?, ?)", productos_lista)

    # Ingredientes
    ingredientes_lista = [
        ('Queso Extra', 1.50), ('Bacon', 1.00), ('Champiñones', 0.80), ('Cebolla', 0.50),
        ('Pimiento', 0.50), ('Aceitunas', 0.70), ('Jamón York', 1.00), ('Atún', 1.20),
        ('Carne Picada', 1.50), ('Pollo', 1.50), ('Salsa Barbacoa Extra', 0.50), ('Huevo', 1.00)
    ]
    cursor.executemany("INSERT INTO ingredientes (nombre, precio) VALUES (?, ?)", ingredientes_lista)

    # Clientes
    clientes_lista = [
        ('María García', '976 111 222', 'C/ Mayor 12, Alagón'),
        ('Carlos Ruiz', '976 333 444', 'Av. Constitución 4, Alagón'),
        ('Ana López', '676 555 666', 'C/ San Roque 8, Alagón'),
        ('Pedro Martínez', '676 777 888', 'C/ Real 20, Alagón'),
        ('Lucía Sanz', '600 123 456', 'Plaza España 1, Alagón'),
        ('Javier Gómez', '976 999 000', 'C/ Nueva 45, Alagón'),
        ('Elena Beltrán', '611 222 333', 'C/ Goya 5, Alagón'),
        ('Roberto Cano', '644 555 666', 'Av. Zaragoza 10, Alagón'),
        ('Carmen Gil', '976 444 555', 'C/ San Jorge 2, Alagón'),
        ('Luis Pardo', '655 444 333', 'C/ Damas 8, Alagón')
    ]
    cursor.executemany("INSERT INTO clientes (nombre, telefono, direccion) VALUES (?, ?, ?)", clientes_lista)

    # Empleados
    empleados_lista = [
        ('Laura Fernández', 'admin', 'admin'),
        ('Javier Sanz', 'encargado1', 'encargado'),
        ('Marta Ibáñez', 'emp1', 'empleado'),
        ('Diego Peral', 'emp2', 'empleado')
    ]
    cursor.executemany("INSERT INTO empleados (nombre, usuario, rol) VALUES (?, ?, ?)", empleados_lista)

    # Generar Pedidos de 2 semanas (Con personalización ocasional)
    pedidos_totales = []
    
    start_date = datetime.now() - timedelta(days=14)
    
    for day in range(15):
        current_day = start_date + timedelta(days=day)
        num_pedidos = random.randint(15, 25) if current_day.weekday() >= 4 else random.randint(8, 15)
        
        for _ in range(num_pedidos):
            if random.random() > 0.4: hour = random.randint(19, 23)
            else: hour = random.randint(12, 15)
            minute = random.randint(0, 59)
            fecha_str = current_day.replace(hour=hour, minute=minute).strftime("%Y-%m-%d %H:%M")
            
            cliente_id = random.randint(1, 10)
            tipo = random.choice(['domicilio', 'recoger'])
            
            if (datetime.now() - current_day).days > 0:
                estado = 'entregado' if random.random() > 0.1 else 'cancelado'
            else:
                estado = random.choice(['nuevo', 'preparando', 'enviado', 'entregado'])
            
            num_items = random.randint(1, 4)
            items = []
            total = 0
            for _ in range(num_items):
                p_idx = random.randint(0, len(productos_lista)-1)
                cant = random.randint(1, 2)
                
                # Personalización: añadir ingredientes si es pizza (ids 1-6)
                added_ingredients = []
                extra_cost = 0
                if p_idx < 6 and random.random() > 0.6:
                    num_extras = random.randint(1, 3)
                    for _ in range(num_extras):
                        ing_idx = random.randint(0, len(ingredientes_lista)-1)
                        added_ingredients.append(ing_idx + 1)
                        extra_cost += ingredientes_lista[ing_idx][1]
                
                items.append({
                    "prod": p_idx + 1, 
                    "cant": cant, 
                    "ingredientes": added_ingredients
                })
                total += (productos_lista[p_idx][1] + extra_cost) * cant
            
            pedidos_totales.append((cliente_id, json.dumps(items), tipo, estado, fecha_str, round(total, 2), ''))

    cursor.executemany("""
        INSERT INTO pedidos (clienteId, items, tipo, estado, fecha, total, notas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, pedidos_totales)

    conn.commit()
    conn.close()
    print(f"Base de datos poblada con {len(pedidos_totales)} pedidos personalizados.")

if __name__ == "__main__":
    init_db()
