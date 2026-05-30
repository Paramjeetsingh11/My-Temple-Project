const PublishedContentModel = require('../models/publishedContentModel');

const actorFromReq = (req) => ({ id: req.user.id, role: req.user.role });

exports.getPublishedContent = async (req, res) => {
  try {
    const actor = actorFromReq(req);
    const [workflow, templeContent, aarti, events, media] = await Promise.all([
      PublishedContentModel.getWorkflowPublications(actor).catch(() => []),
      PublishedContentModel.getTempleContentVersions(actor).catch(() => []),
      PublishedContentModel.getAartiVersions(actor).catch(() => []),
      PublishedContentModel.getEventVersions(actor).catch(() => []),
      PublishedContentModel.getMediaPublications(actor).catch(() => [])
    ]);

    res.json({
      success: true,
      data: {
        workflow,
        templeContent,
        aarti,
        events,
        media,
        counts: {
          workflow: workflow.length,
          templeContent: templeContent.length,
          aarti: aarti.length,
          events: events.length,
          media: media.length
        }
      }
    });
  } catch (err) {
    const message = err.message || 'Failed to load published content';
    const status = message.toLowerCase().includes('unauthorized') ? 403 : 500;
    res.status(status).json({ success: false, message });
  }
};
