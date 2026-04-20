# StudySidekick

I used this for studying for my Quals... hope you find it useful

StudySidekick is a local-first, privacy-focused study tool designed to turn complex information into long-term knowledge. Whether you're preparing for a PhD qualifying exam, medical boards, or learning a new language, StudySidekick provides the high-end consumer experience you deserve.

## Local Development

If you'd like to run StudySidekick locally or contribute to the project:

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/yourusername/study-sidekick.git
    cd study-sidekick
    ```
2.  **Install dependencies**:
    ```bash
    npm install
    ```
3.  **Run the development server**:
    ```bash
    npm run dev
    ```
4.  **Build for production**:
    ```bash
    npm run build
    ```

## Core Features

-   **Multi-Subject Management**: Effortlessly switch between different knowledge bases (physics, law, medicine booth).
-   **Spaced Repetition (SM-2)**: Uses the industry-standard SuperMemo-2 algorithm to schedule your reviews at the optimal time.
-   **Client-Side AI**: Integrated with Google Gemini for instant hint generation and challenging follow-up questions.
-   **Knowledge Graph**: Visualize how your questions interconnect across categories and topic tags.
-   **Topic Tagging**: Organize your studies with granular tags and filter your review sessions accordingly.
-   **Privacy First**: All your data, study progress, and API keys stay right in your browser's IndexedDB. No servers, no tracking.

## Getting Started

### 1. Setup AI Assistance
StudySidekick uses the **Gemini 1.5 Flash** model to provide MIT-level hints and follow-up questions.
1.  Get a free API Key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2.  Open **Settings** in the app.
3.  Paste your key into the **Gemini API Key** field.

### 2. Import Your Questions
You can bring your data from Excel, Google Sheets, or any JSON source.

#### The CSV Format (Recommended)
Export your spreadsheet as a `.csv` file. StudySidekick looks for these column headers:

| Header | Description | Example |
| :--- | :--- | :--- |
| `question` | The main question text (Supports LaTeX) | `What is the value of $\hbar$?` |
| `answer` | The comprehensive correct answer | `Approximately $1.05 \times 10^{-34}$ J s.` |
| `hint` | (Optional) A subtle clue | `Think about Planck's constant divided by $2\pi$.` |
| `category` | The broad subject | `Quantum Mechanics` |
| `tags` | (Optional) Comma-separated topics | `fundamental constants, history` |
| `difficulty` | 1 (Easy) to 5 (Hard) | `2` |

#### The JSON Format
For developers, you can import a JSON bundle:
```json
{
  "name": "My Subject",
  "questions": [
    {
      "question": "Example Question",
      "expected_answer": "Example Answer",
      "category": "Science",
      "tags": ["space", "nasa"],
      "difficulty": 3
    }
  ]
}
```

## Study Modes

-   **Due Today**: Your daily dose of Spaced Repetition.
-   **Category Drill**: Target a specific project or weakness.
-   **Hardest First**: Tackle the cards you struggle with most.
-   **AI Follow-Ups**: Tap the action button during review to get a deep, conceptual follow-up from the "Committee" (AI).

## Keyboard Shortcuts

-   `→` or `k`: **Know it** (Right Swipe)
-   `←` or `j`: **Don't know** (Left Swipe)
-   `Space`: **Flip card** (Reveal hint/answer)
-   `u`: **Undo** last review
-   `d`: Go to **Dashboard**
-   `s`: Go to **Study**

---
*Created for life-long learners who value their data and their time.*
