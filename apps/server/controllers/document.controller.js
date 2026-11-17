export const getWorkspaceDocuments = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Documents retrieved successfully",
    data: {
      documents: [],
    },
  });
};

export const uploadDocument = (req, res) => {

    
  res.status(200).json({
    success: true,
    message: "Document has been uploaded",
  });
};
