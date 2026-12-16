"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = getFullSourceSpace;
var _bluebird = _interopRequireDefault(require("bluebird"));
var _listr = _interopRequireDefault(require("listr"));
var _listrVerboseRenderer = _interopRequireDefault(require("listr-verbose-renderer"));
var _listr2 = require("contentful-batch-libs/dist/listr");
var _logging = require("contentful-batch-libs/dist/logging");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const MAX_ALLOWED_LIMIT = 1000;
let pageLimit = MAX_ALLOWED_LIMIT;

/**
 * Gets all the content from a space via the delivery and management API. This includes
 * content in draft state.
 */
function getFullSourceSpace({
  client,
  cdaClient,
  spaceId,
  environmentId = 'master',
  skipContentModel,
  skipContent,
  skipWebhooks,
  skipRoles,
  skipEditorInterfaces,
  includeDrafts,
  includeArchived,
  maxAllowedLimit,
  listrOptions,
  queryEntries,
  queryAssets
}) {
  pageLimit = maxAllowedLimit || MAX_ALLOWED_LIMIT;
  listrOptions = listrOptions || {
    renderer: _listrVerboseRenderer.default
  };
  return new _listr.default([{
    title: 'Connecting to space',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return client.getSpace(spaceId).then(space => {
        ctx.space = space;
        return space.getEnvironment(environmentId);
      }).then(environment => {
        ctx.environment = environment;
      });
    })
  }, {
    title: 'Fetching content types data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedGet({
        source: ctx.environment,
        method: 'getContentTypes'
      }).then(extractItems).then(items => {
        ctx.data.contentTypes = items;
      });
    }),
    skip: () => skipContentModel
  }, {
    title: 'Fetching editor interfaces data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return getEditorInterfaces(ctx.data.contentTypes).then(editorInterfaces => {
        ctx.data.editorInterfaces = editorInterfaces.filter(editorInterface => {
          return editorInterface !== null;
        });
      });
    }),
    skip: ctx => skipContentModel || ctx.data.contentTypes.length === 0 && 'Skipped since no content types downloaded'
  }, {
    title: 'Fetching Published content entries data on in last published version',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      const source = cdaClient;
      queryEntries = queryEntries || {};
      queryEntries.include = 0;
      queryEntries.locale = '*';
      return pagedGet({
        source,
        method: 'getEntries',
        query: queryEntries
      }).then(extractItems).then(items => {
        items.map(item => {
          item.sys.publishedVersion = 1;
        });
        ctx.data.entries = items;
      });
    }),
    skip: () => skipContent
  }, {
    title: 'Fetching Draft & Archived content entries data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedGet({
        source: ctx.environment,
        method: 'getEntries',
        query: queryEntries
      }).then(extractItems).then(items => filterPublished(items)).then(items => {
        ctx.data.entries = ctx.data.entries.concat(items);
      });
    }),
    skip: () => skipContent
  }, {
    title: 'Fetching Published assets data on in last published version',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      const source = cdaClient || ctx.environment;
      queryAssets = queryAssets || {};
      queryAssets.locale = '*';
      return pagedGet({
        source,
        method: 'getAssets',
        query: queryAssets
      }).then(extractItems).then(items => {
        items.map(item => {
          item.sys.publishedVersion = 1;
        });
        ctx.data.assets = items;
      });
    }),
    skip: () => skipContent
  }, {
    title: 'Fetching Draft & Archived assets data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedGet({
        source: ctx.environment,
        method: 'getAssets',
        query: queryAssets
      }).then(extractItems).then(items => filterPublished(items)).then(items => {
        ctx.data.assets = ctx.data.assets.concat(items);
      });
    }),
    skip: () => skipContent
  }, {
    title: 'Fetching locales data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedGet({
        source: ctx.environment,
        method: 'getLocales'
      }).then(extractItems).then(items => {
        ctx.data.locales = items;
      });
    }),
    skip: () => skipContentModel
  }, {
    title: 'Fetching webhooks data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedGet({
        source: ctx.space,
        method: 'getWebhooks'
      }).then(extractItems).then(items => {
        ctx.data.webhooks = items;
      });
    }),
    skip: () => skipWebhooks || environmentId !== 'master' && 'Webhooks can only be exported from master environment'
  }, {
    title: 'Fetching roles data',
    task: (0, _listr2.wrapTask)((ctx, task) => {
      return pagedRolesGet(ctx.space).then(items => {
        ctx.data.roles = items;
      });
    }),
    skip: () => skipRoles || environmentId !== 'master' && 'Roles can only be exported from master environment'
  }], listrOptions);
}
function getEditorInterfaces(contentTypes) {
  return _bluebird.default.map(contentTypes, (contentType, index, length) => {
    return contentType.getEditorInterface().then(editorInterface => {
      _logging.logEmitter.emit('info', `Fetched editor interface for ${contentType.name}`);
      return editorInterface;
    }).catch(() => {
      // old contentTypes may not have an editor interface but we'll handle in a later stage
      // but it should not stop getting the data process
      _logging.logEmitter.emit('warning', `No editor interface found for ${contentType}`);
      return _bluebird.default.resolve(null);
    });
  }, {
    concurrency: 6
  });
}

/**
 * Gets all the existing entities based on pagination parameters.
 * The first call will have no aggregated response. Subsequent calls will
 * concatenate the new responses to the original one.
 */
function pagedGet({
  source,
  method,
  skip = 0,
  aggregatedResponse = null,
  query = null
}) {
  const fullQuery = Object.assign({}, {
    skip: skip,
    limit: pageLimit,
    order: 'sys.createdAt,sys.id'
  }, query);
  return source[method](fullQuery).then(response => {
    if (!aggregatedResponse) {
      aggregatedResponse = response;
    } else {
      aggregatedResponse.items = aggregatedResponse.items.concat(response.items);
    }
    const page = Math.ceil(skip / pageLimit) + 1;
    const pages = Math.ceil(response.total / pageLimit);
    _logging.logEmitter.emit('info', `Fetched ${aggregatedResponse.items.length} of ${response.total} items (Page ${page}/${pages})`);
    if (skip + pageLimit <= response.total) {
      return pagedGet({
        source,
        method,
        skip: skip + pageLimit,
        aggregatedResponse,
        query
      });
    }
    return aggregatedResponse;
  });
}

/**
 * Gets all the roles. Contentful replaces the offset pagination of this endpoint by a cursor one in
 * February 2027 (`pages.next` instead of `total`), so both response shapes are supported.
 * https://www.contentful.com/developers/api-changes/space-roles-collection-endpoints-update/
 */
async function pagedRolesGet(space) {
  const query = {
    limit: pageLimit,
    order: 'sys.createdAt,sys.id'
  };
  let response = await space.getRoles(query);
  const roles = [...response.items];
  while (response.items.length > 0) {
    if (response.pages?.next) {
      response = await space.getRoles({
        ...query,
        pageNext: cursorFromLink(response.pages.next)
      });
    } else if (!response.pages && roles.length < response.total) {
      response = await space.getRoles({
        ...query,
        skip: roles.length
      });
    } else {
      break;
    }
    roles.push(...response.items);
  }
  _logging.logEmitter.emit('info', `Fetched ${roles.length} roles`);
  return roles;
}

// `pages.next` is a link such as `/spaces/<id>/roles?limit=100&pageNext=<cursor>`
function cursorFromLink(link) {
  return new URL(link, 'https://api.contentful.com').searchParams.get('pageNext') || link;
}
function extractItems(response) {
  return response.items;
}
function filterPublished(items) {
  return items.filter(item => !item.sys.publishedVersion);
}

// function filterDrafts (items, includeDrafts) {
//   return includeDrafts ? items : items.filter((item) => !!item.sys.publishedVersion || !!item.sys.archivedVersion)
// }

// function filterArchived (items, includeArchived) {
//   return includeArchived ? items : items.filter((item) => !item.sys.archivedVersion)
// }
module.exports = exports.default;