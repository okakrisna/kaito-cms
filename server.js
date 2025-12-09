const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 5000;

// Configuration
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_BASE = path.join(__dirname, 'kaito.com', 'wp-content', 'uploads');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('kaito.com'));

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_BASE)) fs.mkdirSync(UPLOAD_BASE, { recursive: true });

// Initialize DB
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ projects: [], orders: [] }, null, 2));
}

// Helper functions
const loadDb = () => {
    try {
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (err) {
        return { projects: [], orders: [] };
    }
};

const saveDb = (data) => {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
};

// --- API Endpoints ---

// Get all projects (or single by slug)
app.get('/api/projects', (req, res) => {
    const db = loadDb();
    let projects = db.projects || [];

    // Filter by slug (returns single project - the NEWEST one if duplicates exist)
    const slug = req.query.slug;
    if (slug) {
        // Find all projects with this slug, sort by created_at descending, take first (newest)
        const matchingProjects = projects
            .filter(p => p.slug === slug)
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        if (matchingProjects.length > 0) {
            return res.json(matchingProjects[0]);
        } else {
            return res.status(404).json({ error: 'Project not found' });
        }
    }

    // Filter by status
    const status = req.query.status;
    if (status) {
        projects = projects.filter(p => p.status === status);
    }
    res.json(projects);
});

// Get all orders (alias for projects for now, or use orders array if separate)
app.get('/api/orders', (req, res) => {
    const db = loadDb();
    // In this local setup, let's treat projects as orders since they share structure
    // If you explicitly wanted separate orders, we could use db.orders
    res.json(db.projects || []);
});

// Get single project
app.get('/api/projects/:id', (req, res) => {
    const db = loadDb();
    const project = (db.projects || []).find(p => p.id === req.params.id);
    if (project) {
        res.json(project);
    } else {
        res.status(404).json({ error: 'Project not found' });
    }
});

// Create project
app.post('/api/projects', (req, res) => {
    const db = loadDb();
    const newProject = {
        id: uuidv4(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        status: 'in_progress',
        views_count: 0,
        ...req.body
    };

    if (!newProject.slug) {
        const slugBase = (newProject.couple_names || 'wedding').toLowerCase().replace(/ & /g, '-').replace(/ /g, '-');
        newProject.slug = `${slugBase}-${newProject.id.substring(0, 8)}`;
    }

    if (!db.projects) db.projects = [];
    db.projects.push(newProject);
    saveDb(db);
    res.status(201).json(newProject);
});

// Update project
app.patch('/api/projects/:id', (req, res) => {
    const db = loadDb();
    const projects = db.projects || [];
    const index = projects.findIndex(p => p.id === req.params.id);

    if (index !== -1) {
        projects[index] = { ...projects[index], ...req.body, updated_at: new Date().toISOString() };
        db.projects = projects;
        saveDb(db);
        res.json(projects[index]);
    } else {
        res.status(404).json({ error: 'Project not found' });
    }
});

// Delete project
app.delete('/api/projects/:id', (req, res) => {
    const db = loadDb();
    const initialLen = (db.projects || []).length;
    db.projects = (db.projects || []).filter(p => p.id !== req.params.id);

    if (db.projects.length < initialLen) {
        saveDb(db);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Project not found' });
    }
});

// --- Upload Endpoint ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const dir = path.join(UPLOAD_BASE, String(year), month);
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        cb(null, `${timestamp}_${file.originalname.replace(/\s+/g, '_')}`);
    }
});

const upload = multer({ storage });

app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    // Construct relative path for frontend
    // Windows path separator is \, we need / for URL
    const relativePath = path.relative(path.join(__dirname, 'kaito.com'), req.file.path).split(path.sep).join('/');
    res.json({ path: '/' + relativePath }); // Add leading slash for absolute path from root
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📂 Serving files from: kaito.com`);
});
