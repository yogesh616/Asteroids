import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const PORT = 3000;

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors({
    origin: '*'
}));

app.use(express.static(path.join(__dirname, 'game'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.js')) {
            res.setHeader('Content-Type', 'application/javascript');
        }
    }
}));

app.get('/', async (req, res) => {
    res.sendFile(path.join(__dirname, 'game', 'game.html'));
});

app.listen(PORT, () => {
    console.log('Server is running on port', PORT);
});
