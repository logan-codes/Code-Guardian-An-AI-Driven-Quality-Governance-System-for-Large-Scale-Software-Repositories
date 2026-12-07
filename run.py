import uvicorn

if __name__ == "__main__":
    print("Starting CodeGuardian Proof-of-Concept on http://127.0.0.1:8000 ...")
    print("Open http://127.0.0.1:8000 in your browser to view the Quality Dashboard.")
    print("Open http://127.0.0.1:8000/docs for Swagger/OpenAPI documentation.")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
