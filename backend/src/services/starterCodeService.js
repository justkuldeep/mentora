/**
 * Generates tailored, immediately runnable starter code for each project
 * across JavaScript, Python, C++, and Java.
 */

export function detectRecommendedLanguage(project) {
  const haystack = `${project.title} ${(project.technologies || []).join(' ')} ${(project.skillsRequired || []).join(' ')}`.toLowerCase();
  if (haystack.includes('c++') || haystack.includes('cpp')) return 'cpp';
  if (haystack.includes('java ') || haystack.includes('spring')) return 'java';
  if (
    haystack.includes('python') ||
    haystack.includes('fastapi') ||
    haystack.includes('scikit') ||
    haystack.includes('pytorch') ||
    haystack.includes('pandas') ||
    haystack.includes('langgraph') ||
    haystack.includes('langchain') ||
    haystack.includes('rag')
  ) {
    return 'python';
  }
  return 'javascript';
}

function getBlueprintKey(project) {
  const s = `${project.slug || ''} ${project.title || ''}`.toLowerCase();
  if (s.includes('todo') || s.includes('to-do') || s.includes('task') || s.includes('habit') || s.includes('kanban')) return 'todo';
  if (s.includes('expense') || s.includes('finance') || s.includes('budget') || s.includes('ecommerce') || s.includes('e-commerce')) return 'finance';
  if (s.includes('weather') || s.includes('portfolio')) return 'weather_web';
  if (s.includes('auth') || s.includes('rbac') || s.includes('security') || s.includes('rest') || s.includes('api') || s.includes('gateway')) return 'api_auth';
  if (s.includes('vector') || s.includes('rag') || s.includes('churn') || s.includes('dataset') || s.includes('agent') || s.includes('ai') || s.includes('eval')) return 'ai_data';
  return 'generic';
}

export function buildStarterTemplatesForProject(project, milestones = []) {
  const key = getBlueprintKey(project);
  const title = project.title || 'Project Sandbox';
  const techs = (project.technologies || []).slice(0, 4).join(', ') || 'Core Stack';
  const m1 = milestones[0]?.title || 'Core Data Model & Requirements';
  const m2 = milestones[1]?.title || 'Primary Implementation Workflow';

  if (key === 'todo') {
    return {
      javascript: `// ============================================================================
// Project: ${title}
// Stack: ${techs}
// Milestone Focus: ${m1} -> ${m2}
// ============================================================================

class TaskStore {
  constructor() {
    this.tasks = [];
    this.nextId = 1;
  }

  addTask(title, priority = "medium") {
    const clean = title.trim();
    if (!clean) throw new Error("Task title cannot be empty");
    const task = { id: this.nextId++, title: clean, priority, completed: false };
    this.tasks.push(task);
    return task;
  }

  toggleTask(id) {
    this.tasks = this.tasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
  }

  filterTasks(status = "all", query = "") {
    const q = query.trim().toLowerCase();
    return this.tasks.filter((t) => {
      const statusOk =
        status === "all" ||
        (status === "completed" && t.completed) ||
        (status === "active" && !t.completed);
      const queryOk = !q || t.title.toLowerCase().includes(q);
      return statusOk && queryOk;
    });
  }
}

// --- Try running and extending this starter logic ---
const store = new TaskStore();
store.addTask("Design semantic UI layout", "high");
store.addTask("Implement localStorage persistence", "high");
store.addTask("Add live search filter", "medium");
store.toggleTask(1);

console.log("All tasks:", store.filterTasks("all"));
console.log("Active tasks:", store.filterTasks("active"));
console.log("Search 'filter':", store.filterTasks("all", "filter"));

// TODO Challenge:
// 1. Add editTask(id, newTitle) and deleteTask(id) methods.
// 2. Add serialize() / hydrate(jsonStr) to simulate localStorage persistence.
`,
      python: `# ============================================================================
# Project: ${title}
# Stack: ${techs}
# Milestone Focus: ${m1} -> ${m2}
# ============================================================================
from dataclasses import dataclass, asdict
import json


@dataclass
class Task:
    id: int
    title: str
    priority: str = "medium"
    completed: bool = False


class TaskStore:
    def __init__(self):
        self.tasks: list[Task] = []
        self._next_id = 1

    def add_task(self, title: str, priority: str = "medium") -> Task:
        clean = title.strip()
        if not clean:
            raise ValueError("Task title cannot be empty")
        task = Task(id=self._next_id, title=clean, priority=priority)
        self._next_id += 1
        self.tasks.append(task)
        return task

    def toggle_task(self, task_id: int) -> None:
        for task in self.tasks:
            if task.id == task_id:
                task.completed = not task.completed

    def filter_tasks(self, status: str = "all", query: str = "") -> list[Task]:
        q = query.strip().lower()
        result = []
        for t in self.tasks:
            if status == "active" and t.completed:
                continue
            if status == "completed" and not t.completed:
                continue
            if q and q not in t.title.lower():
                continue
            result.append(t)
        return result


if __name__ == "__main__":
    store = TaskStore()
    store.add_task("Design task schema", "high")
    store.add_task("Implement filtering & search", "medium")
    store.toggle_task(1)

    print("Active tasks:", [asdict(t) for t in store.filter_tasks("active")])
    print("JSON snapshot:", json.dumps([asdict(t) for t in store.tasks], indent=2))

    # TODO Challenge: Add delete_task(task_id) and priority sorting!
`,
      cpp: `// Project: ${title}
// Milestone Focus: ${m1} -> ${m2}
#include <iostream>
#include <string>
#include <vector>

struct Task {
    int id;
    std::string title;
    bool completed = false;
};

int main() {
    std::vector<Task> tasks = {
        {1, "Define Task data model", true},
        {2, "Implement state filtering", false},
        {3, "Handle persistence & edge cases", false}
    };

    std::cout << "=== " << "${title}" << " ===" << std::endl;
    int remaining = 0;
    for (const auto& t : tasks) {
        if (!t.completed) remaining++;
        std::cout << "[" << (t.completed ? "x" : " ") << "] #"
                  << t.id << " " << t.title << std::endl;
    }
    std::cout << "Remaining tasks: " << remaining << std::endl;
    return 0;
}
`,
      java: `// Project: ${title}
// Milestone Focus: ${m1} -> ${m2}
import java.util.*;

public class Main {
    static class Task {
        int id;
        String title;
        boolean completed;

        Task(int id, String title, boolean completed) {
            this.id = id;
            this.title = title;
            this.completed = completed;
        }
    }

    public static void main(String[] args) {
        List<Task> tasks = new ArrayList<>();
        tasks.add(new Task(1, "Design task model", true));
        tasks.add(new Task(2, "Build toggle & filter logic", false));
        tasks.add(new Task(3, "Validate empty input edge cases", false));

        long activeCount = tasks.stream().filter(t -> !t.completed).count();
        System.out.println("=== ${title} ===");
        for (Task t : tasks) {
            System.out.printf("[%s] #%d %s%n", t.completed ? "x" : " ", t.id, t.title);
        }
        System.out.println("Active tasks remaining: " + activeCount);
    }
}
`,
    };
  }

  if (key === 'finance') {
    return {
      javascript: `// ============================================================================
// Project: ${title}
// Stack: ${techs}
// Milestone Focus: ${m1} -> ${m2}
// ============================================================================

const transactions = [
  { id: 1, title: "Freelance Milestone", type: "income", category: "Work", amount: 1200 },
  { id: 2, title: "Cloud Hosting", type: "expense", category: "Infrastructure", amount: 45 },
  { id: 3, title: "Groceries", type: "expense", category: "Food", amount: 185.5 },
  { id: 4, title: "Technical Books", type: "expense", category: "Learning", amount: 64 },
];

function summarizeLedger(items) {
  return items.reduce(
    (acc, tx) => {
      if (tx.type === "income") {
        acc.totalIncome += tx.amount;
      } else {
        acc.totalExpense += tx.amount;
        acc.byCategory[tx.category] = (acc.byCategory[tx.category] || 0) + tx.amount;
      }
      acc.netBalance = Number((acc.totalIncome - acc.totalExpense).toFixed(2));
      return acc;
    },
    { totalIncome: 0, totalExpense: 0, netBalance: 0, byCategory: {} }
  );
}

const summary = summarizeLedger(transactions);
console.log("Financial Summary:", JSON.stringify(summary, null, 2));

// TODO Challenge:
// 1. Add a monthlyBudget check that flags categories exceeding their cap.
// 2. Write an exportToCSV(items) function returning valid CSV lines.
`,
      python: `# ============================================================================
# Project: ${title}
# Stack: ${techs}
# ============================================================================
from collections import defaultdict

transactions = [
    {"id": 1, "title": "Freelance Milestone", "type": "income", "category": "Work", "amount": 1200.0},
    {"id": 2, "title": "Cloud Hosting", "type": "expense", "category": "Infrastructure", "amount": 45.0},
    {"id": 3, "title": "Groceries", "type": "expense", "category": "Food", "amount": 185.5},
    {"id": 4, "title": "Technical Books", "type": "expense", "category": "Learning", "amount": 64.0},
]


def summarize_ledger(items):
    income = sum(t["amount"] for t in items if t["type"] == "income")
    expense = sum(t["amount"] for t in items if t["type"] == "expense")
    by_category = defaultdict(float)
    for t in items:
        if t["type"] == "expense":
            by_category[t["category"]] += t["amount"]
    return {
        "income": round(income, 2),
        "expense": round(expense, 2),
        "net_balance": round(income - expense, 2),
        "by_category": dict(by_category),
    }


print("Summary:", summarize_ledger(transactions))
# TODO Challenge: Add budget threshold warnings per category!
`,
      cpp: `// Project: ${title}
#include <iostream>
#include <iomanip>
#include <string>
#include <vector>

struct Transaction {
    std::string title;
    std::string type;
    double amount;
};

int main() {
    std::vector<Transaction> txs = {
        {"Freelance Milestone", "income", 1200.00},
        {"Cloud Hosting", "expense", 45.00},
        {"Groceries", "expense", 185.50}
    };
    double income = 0, expense = 0;
    for (const auto& t : txs) {
        if (t.type == "income") income += t.amount;
        else expense += t.amount;
    }
    std::cout << std::fixed << std::setprecision(2);
    std::cout << "Income:  $" << income << "\\n";
    std::cout << "Expense: $" << expense << "\\n";
    std::cout << "Balance: $" << (income - expense) << std::endl;
    return 0;
}
`,
      java: `// Project: ${title}
import java.util.*;

public class Main {
    record Tx(String title, String type, double amount) {}

    public static void main(String[] args) {
        List<String[]> txs = List.of(
            new String[]{"Freelance Milestone", "income", "1200.00"},
            new String[]{"Cloud Hosting", "expense", "45.00"},
            new String[]{"Groceries", "expense", "185.50"}
        );
        double income = 0, expense = 0;
        for (String[] t : txs) {
            double amt = Double.parseDouble(t[2]);
            if (t[1].equals("income")) income += amt;
            else expense += amt;
        }
        System.out.printf("Income: $%.2f | Expense: $%.2f | Net: $%.2f%n", income, expense, income - expense);
    }
}
`,
    };
  }

  if (key === 'api_auth') {
    return {
      javascript: `// ============================================================================
// Project: ${title}
// Stack: ${techs}
// Milestone Focus: ${m1} -> ${m2}
// ============================================================================
const crypto = require("crypto");

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return \`\${salt}:\${hash}\`;
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(":");
  const derived = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(Buffer.from(key, "hex"), derived);
}

function paginate(items, page = 1, limit = 3) {
  const start = (page - 1) * limit;
  return {
    page,
    limit,
    total: items.length,
    totalPages: Math.ceil(items.length / limit),
    data: items.slice(start, start + limit),
  };
}

const storedHash = hashPassword("BuildSecure2026!");
console.log("Password hash stored:", storedHash.slice(0, 32) + "...");
console.log("Valid login check:", verifyPassword("BuildSecure2026!", storedHash));
console.log("Wrong password check:", verifyPassword("wrong-pass", storedHash));
console.log("Paginated response:", paginate(["users", "roadmaps", "projects", "milestones", "skills"], 1, 3));

// TODO Challenge:
// 1. Write a simple HMAC-SHA256 signed token generator & verifier (mini JWT).
// 2. Add role-based permission guard checkRole(userRole, allowedRoles).
`,
      python: `# ============================================================================
# Project: ${title}
# Stack: ${techs}
# ============================================================================
import hashlib
import hmac
import secrets


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1).hex()
    return f"{salt}:{digest}"


def verify_password(password: str, stored: str) -> bool:
    salt, expected = stored.split(":")
    actual = hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1).hex()
    return hmac.compare_digest(actual, expected)


stored = hash_password("BuildSecure2026!")
print("Stored scrypt hash:", stored[:32] + "...")
print("Valid password:", verify_password("BuildSecure2026!", stored))
print("Invalid password:", verify_password("badpass", stored))
# TODO Challenge: Build a sliding-window rate limiter function!
`,
      cpp: `// Project: ${title}
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>

int main() {
    std::unordered_map<std::string, std::vector<std::string>> rbac = {
        {"admin", {"read", "write", "delete"}},
        {"learner", {"read", "write"}}
    };
    auto canAccess = [&](const std::string& role, const std::string& perm) {
        for (const auto& p : rbac[role]) if (p == perm) return true;
        return false;
    };
    std::cout << "learner can write:  " << (canAccess("learner", "write") ? "yes" : "no") << "\\n";
    std::cout << "learner can delete: " << (canAccess("learner", "delete") ? "yes" : "no") << "\\n";
    std::cout << "admin can delete:   " << (canAccess("admin", "delete") ? "yes" : "no") << std::endl;
    return 0;
}
`,
      java: `// Project: ${title}
import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<String, Set<String>> rbac = Map.of(
            "admin", Set.of("read", "write", "delete"),
            "learner", Set.of("read", "write")
        );
        System.out.println("learner write?  " + rbac.get("learner").contains("write"));
        System.out.println("learner delete? " + rbac.get("learner").contains("delete"));
        System.out.println("admin delete?   " + rbac.get("admin").contains("delete"));
    }
}
`,
    };
  }

  if (key === 'ai_data') {
    return {
      python: `# ============================================================================
# Project: ${title}
# Stack: ${techs}
# Milestone Focus: ${m1} -> ${m2}
# ============================================================================
import math
from collections import Counter


def tokenize(text: str) -> Counter:
    words = [w.strip(".,!?;:()").lower() for w in text.split()]
    return Counter(w for w in words if len(w) > 2)


def cosine_similarity(c1: Counter, c2: Counter) -> float:
    common = set(c1.keys()) & set(c2.keys())
    dot = sum(c1[k] * c2[k] for k in common)
    mag1 = math.sqrt(sum(v * v for v in c1.values()))
    mag2 = math.sqrt(sum(v * v for v in c2.values()))
    return round(dot / (mag1 * mag2), 4) if mag1 and mag2 else 0.0


documents = [
    ("doc-1", "FastAPI builds typed async Python REST APIs with Pydantic validation"),
    ("doc-2", "LangGraph orchestrates stateful multi-step AI agent workflows"),
    ("doc-3", "Vector search ranks documents using cosine similarity over embeddings"),
]

query = "How does semantic vector search rank AI documents?"
q_vec = tokenize(query)
ranked = sorted(
    [(cosine_similarity(q_vec, tokenize(text)), doc_id, text) for doc_id, text in documents],
    reverse=True,
)

print(f"Query: {query}\\n")
for score, doc_id, text in ranked:
    print(f"  [{score:.4f}] {doc_id}: {text}")

# TODO Challenge:
# 1. Implement document chunking with configurable chunk_size & overlap.
# 2. Add stop-word filtering to improve retrieval precision!
`,
      javascript: `// ============================================================================
// Project: ${title}
// Stack: ${techs}
// ============================================================================
function tokenize(text) {
  const freq = {};
  for (const raw of text.toLowerCase().split(/\\W+/)) {
    if (raw.length > 2) freq[raw] = (freq[raw] || 0) + 1;
  }
  return freq;
}

function cosineSim(a, b) {
  let dot = 0, magA = 0, magB = 0;
  for (const k in a) { magA += a[k] ** 2; if (b[k]) dot += a[k] * b[k]; }
  for (const k in b) { magB += b[k] ** 2; }
  return magA && magB ? Number((dot / (Math.sqrt(magA) * Math.sqrt(magB))).toFixed(4)) : 0;
}

const docs = [
  { id: "doc-1", text: "FastAPI builds typed Python APIs with Pydantic schemas" },
  { id: "doc-2", text: "Vector search ranks passages with cosine similarity" },
];
const q = tokenize("cosine vector search passages");
console.log(docs.map((d) => ({ id: d.id, score: cosineSim(q, tokenize(d.text)) })));
`,
      cpp: `// Project: ${title}
#include <cmath>
#include <iostream>
#include <vector>

double cosineSimilarity(const std::vector<double>& a, const std::vector<double>& b) {
    double dot = 0, ma = 0, mb = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        dot += a[i] * b[i]; ma += a[i] * a[i]; mb += b[i] * b[i];
    }
    return (ma && mb) ? dot / (std::sqrt(ma) * std::sqrt(mb)) : 0.0;
}

int main() {
    std::vector<double> query = {1.0, 0.8, 0.2};
    std::vector<double> docA  = {0.9, 0.7, 0.1};
    std::vector<double> docB  = {0.1, 0.2, 0.95};
    std::cout << "Similarity(query, docA): " << cosineSimilarity(query, docA) << "\\n";
    std::cout << "Similarity(query, docB): " << cosineSimilarity(query, docB) << std::endl;
    return 0;
}
`,
      java: `// Project: ${title}
public class Main {
    static double cosine(double[] a, double[] b) {
        double dot = 0, ma = 0, mb = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i]; ma += a[i] * a[i]; mb += b[i] * b[i];
        }
        return (ma > 0 && mb > 0) ? dot / (Math.sqrt(ma) * Math.sqrt(mb)) : 0.0;
    }

    public static void main(String[] args) {
        double[] q = {1.0, 0.8, 0.2};
        double[] d1 = {0.9, 0.7, 0.1};
        double[] d2 = {0.1, 0.2, 0.95};
        System.out.printf("Similarity(q, d1) = %.4f%n", cosine(q, d1));
        System.out.printf("Similarity(q, d2) = %.4f%n", cosine(q, d2));
    }
}
`,
    };
  }

  // Generic / Weather / Portfolio / Custom domain tailored starter templates
  return {
    javascript: `// ============================================================================
// Project: ${title}
// Stack: ${techs}
// Active Milestone: ${m1}
// ============================================================================

const projectBlueprint = {
  title: ${JSON.stringify(title)},
  milestones: ${JSON.stringify((milestones || []).slice(0, 4).map((m) => m.title))},
};

function normalizeAndValidateInput(raw) {
  if (!raw || typeof raw.name !== "string" || !raw.name.trim()) {
    throw new Error("Input requires a non-empty 'name' field.");
  }
  return {
    id: Date.now(),
    name: raw.name.trim(),
    status: "ready",
  };
}

console.log("Booting sandbox for:", projectBlueprint.title);
console.log("Sample validated record:", normalizeAndValidateInput({ name: "  First Prototype  " }));

// TODO Challenge:
// Implement your core data transformation for "${m1}"
// and test at least two edge cases below!
`,
    python: `# ============================================================================
# Project: ${title}
# Stack: ${techs}
# Active Milestone: ${m1}
# ============================================================================

def validate_record(name: str) -> dict:
    clean = name.strip()
    if not clean:
        raise ValueError("Name cannot be empty")
    return {"name": clean, "status": "ready"}


if __name__ == "__main__":
    print("Sandbox active for:", ${JSON.stringify(title)})
    sample = validate_record("  First Working Slice  ")
    print("Validated output:", sample)

    # TODO Challenge:
    # Build and test your core logic for "${m1}" right here!
`,
    cpp: `// ============================================================================
// Project: ${title}
// Active Milestone: ${m1}
// ============================================================================
#include <iostream>
#include <string>
#include <vector>

int main() {
    std::vector<std::string> steps = {
        ${JSON.stringify(m1)},
        ${JSON.stringify(m2)}
    };

    std::cout << "=== " << ${JSON.stringify(title)} << " ===" << std::endl;
    for (size_t i = 0; i < steps.size(); ++i) {
        std::cout << "Milestone " << (i + 1) << ": " << steps[i] << std::endl;
    }
    return 0;
}
`,
    java: `// ============================================================================
// Project: ${title}
// Active Milestone: ${m1}
// ============================================================================
import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> steps = List.of(
            ${JSON.stringify(m1)},
            ${JSON.stringify(m2)}
        );
        System.out.println("=== " + ${JSON.stringify(title)} + " ===");
        for (int i = 0; i < steps.size(); i++) {
            System.out.println("Milestone " + (i + 1) + ": " + steps.get(i));
        }
    }
}
`,
  };
}
