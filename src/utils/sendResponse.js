// Every successful response has the same shape, so the frontend always knows what to expect:
// { success, message, meta?, data }
const sendResponse = (res, { statusCode = 200, message, meta, data }) => {
  res.status(statusCode).json({ success: true, message, meta, data });
};

export default sendResponse;
