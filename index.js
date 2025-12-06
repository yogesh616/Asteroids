const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'game')));
app.use(cors({
    origin: '*'
}));

app.get('/', async (req, res) => {
    res.sendFile(path.join(__dirname, 'game', 'game.html'));
});


app.listen(PORT, () => {
    console.log('sever is running on port', PORT);
});