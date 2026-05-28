require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Inyecta io en cada request
app.use((req, _res, next) => { req.io = io; next(); });

// Rutas
app.use('/api/pisos',          require('./routes/pisos'));
app.use('/api/p/:pisoId/tareas',        require('./routes/tareas'));
app.use('/api/p/:pisoId/turnos',        require('./routes/turnos'));
app.use('/api/p/:pisoId/gastos',        require('./routes/gastos'));
app.use('/api/p/:pisoId/compra',        require('./routes/compra'));
app.use('/api/p/:pisoId/mensajes',      require('./routes/mensajes'));
app.use('/api/p/:pisoId/debates',       require('./routes/debates'));
app.use('/api/p/:pisoId/reclamaciones', require('./routes/reclamaciones'));

// Fallback SPA
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Socket.io
io.on('connection', (socket) => {
  socket.on('join-piso', (codigo) => {
    socket.join(`piso:${codigo}`);
  });
  socket.on('leave-piso', (codigo) => {
    socket.leave(`piso:${codigo}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
