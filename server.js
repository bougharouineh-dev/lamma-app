const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));

const MAX = 8;
const questions = {
  truth: ['شنو أكثر موقف حشمتي فيه؟', 'شنو الحلم لي باقي ما حققتيه؟', 'شكون أكثر واحد كيضحكك؟', 'شنو أغرب ماكلة كتعجبك؟'],
  dare: ['قلد شي معلق ديال الماتش', 'عاود نكتة', 'هضر 30 ثانية بلا ما تقول "أنا"', 'وصف نهارك بحال نشرة الأخبار']
};
const members = room => [...(io.sockets.adapter.rooms.get(room) || [])]
  .map(id => ({ id, name: io.sockets.sockets.get(id).data.name }));

io.on('connection', socket => {
  socket.on('join', ({ name, room } = {}, reply) => {
    if (typeof reply !== 'function' || socket.data.room) return;
    name = String(name || '').trim().slice(0, 20);
    room = String(room || '').trim().slice(0, 30);
    if (!name || !room) return reply({ error: 'دخل الاسم واسم الغرفة' });
    room = 'r:' + room;
    const peers = members(room);
    if (peers.length >= MAX) return reply({ error: 'الغرفة عامرة' });
    socket.data = { name, room };
    socket.join(room);
    reply({ peers });
    io.to(room).emit('members', members(room));
  });
  socket.on('signal', ({ to, data } = {}) => {
    const other = io.sockets.sockets.get(to);
    if (socket.data.room && other && other.data.room === socket.data.room)
      other.emit('signal', { from: socket.id, data });
  });
  socket.on('play', type => {
    const { room, name } = socket.data;
    if (!room || !Object.hasOwn(questions, type)) return;
    const list = questions[type];
    io.to(room).emit('card', { name, type, text: list[Math.floor(Math.random() * list.length)] });
  });
  socket.on('disconnect', () => {
    const { room } = socket.data;
    if (!room) return;
    io.to(room).emit('left', socket.id);
    io.to(room).emit('members', members(room));
  });
});
server.listen(process.env.PORT || 3000);
