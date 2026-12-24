# Job-Image: Standard-Image der Factory mit längerer Wartezeit auf Hintergrund-Agenten.
# Ohne diesen Wert bricht `claude -p` den QA-Agenten nach 10 Minuten ab.
FROM software-factory-job:latest
ENV CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=2700000
