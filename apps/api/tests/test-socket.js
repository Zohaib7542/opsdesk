const { io } = require("socket.io-client");

const socket = io("http://localhost:4001", {
  auth: {
    token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjJiYjM3OGJmZDY2Y2QyYmExMWMwZmEiLCJvcmdhbml6YXRpb25JZCI6IjZiMmJiMzc4YmZkNjZjZDJiYTExYzBmOSIsInJvbGUiOiJvd25lciIsImlhdCI6MTc5ODQ2MDI2NywiZXhwIjoxNzk4NDYxMTY3LCJhdWQiOiJvcHNkZXNrLWNsaWVudCIsImlzcyI6Im9wc2Rlc2stYXBpIn0.ENnD3kqB2hrhIsZbrxIgzmzkKRhNcZ7Cj0CWX5q6z90",
  },
});

socket.on("connect", () => {
  console.log("Connected:", socket.id);
});

socket.on("notification", (data) => {
  console.log("Notification received:");
  console.log(data);
});

socket.on("organization_update", (data) => {
  console.log("Organization update:");
  console.log(data);
});

socket.on("connect_error", (error) => {
  console.log("Connection error:", error.message);
});