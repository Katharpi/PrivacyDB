import express from "express";
import { createServer as createViteServer } from "vite";
import { exec } from "child_process";
import path from "path";
import fs from "fs";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API Route to run the PrivGuard simulation
  app.get("/api/run-simulation", (req, res) => {
    exec("python3 privguard.py --action simulate", (error, stdout, stderr) => {
      if (error) {
        console.error(`exec error: ${error}`);
        return res.status(500).json({ status: "error", errors: stderr || error.message });
      }

      // Extract JSON data from stdout
      let jsonData = null;
      const jsonStart = stdout.indexOf("---JSON_START---");
      const jsonEnd = stdout.indexOf("---JSON_END---");
      
      if (jsonStart !== -1 && jsonEnd !== -1) {
        const jsonStr = stdout.substring(jsonStart + "---JSON_START---".length, jsonEnd).trim();
        try {
          jsonData = JSON.parse(jsonStr);
        } catch (e) {
          console.error("Failed to parse simulation JSON", e);
        }
      }

      res.json({
        status: "success",
        logs: stdout.replace(/---JSON_START---[\s\S]*---JSON_END---/, "").trim(),
        data: jsonData,
        errors: stderr
      });
    });
  });

  // CRUD Endpoints
  app.get("/api/students", (req, res) => {
    exec("python3 privguard.py --action list", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.post("/api/students", express.json(), (req, res) => {
    const { name, gpa, major } = req.body;
    exec(`python3 privguard.py --action insert --name "${name}" --gpa ${gpa} --major "${major}"`, (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.put("/api/students/:id", express.json(), (req, res) => {
    const { id } = req.params;
    const { name, gpa, major } = req.body;
    exec(`python3 privguard.py --action update --id ${id} --name "${name}" --gpa ${gpa} --major "${major}"`, (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.delete("/api/students/:id", (req, res) => {
    const { id } = req.params;
    exec(`python3 privguard.py --action delete --id ${id}`, (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.get("/api/blockchain", (req, res) => {
    exec("python3 privguard.py --action blockchain", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.post("/api/seed", (req, res) => {
    exec("python3 privguard.py --action seed", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });
  
  app.post("/api/attack", (req, res) => {
    exec("python3 privguard.py --action attack", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.post("/api/recover", (req, res) => {
    exec("python3 privguard.py --action recover", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(JSON.parse(stdout));
    });
  });

  app.get("/api/export-csv", (req, res) => {
    exec("python3 privguard.py --action list", (err, stdout) => {
      if (err) return res.status(500).json({ error: err.message });
      const students = JSON.parse(stdout);
      if (students.length === 0) return res.status(400).send("No data to export");
      
      const headers = Object.keys(students[0]).join(",");
      const rows = students.map((s: any) => {
        return Object.values(s).map(val => {
          const str = String(val);
          return str.includes(',') ? `"${str}"` : str;
        }).join(",");
      }).join("\n");
      const csv = `${headers}\n${rows}`;
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=students_audit.csv");
      res.send(csv);
    });
  });

  // API Route to get the results image
  app.get("/api/results-image", (req, res) => {
    const imagePath = path.join(process.cwd(), "research_results.png");
    if (fs.existsSync(imagePath)) {
      res.sendFile(imagePath);
    } else {
      res.status(404).json({ error: "Image not found. Run simulation first." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
