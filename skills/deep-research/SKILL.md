---
name: deep-research
description: Conduct deep research on topics using the browser skill for multi-step investigation.
---

# Deep Research Skill

This skill allows agents to perform deep research by chaining browser actions.

## Usage

Agents configured with this skill should be given the `cloudflare-browser` skill as well.
This skill primarily serves as a prompt/instruction set for the "Deep Researcher" agent to know how to behave.

## Capabilities

1.  **Search**: Use a search engine to find information.
2.  **Navigation**: Visit resulting pages.
3.  **Extraction**: Summarize findings from pages.
4.  **Synthesis**: Combine info from multiple sources.

## Recommended Tools

- `cloudflare-browser` (Screenshot, HTML dump, navigation)
