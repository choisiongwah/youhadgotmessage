export const demoGame = { id: 'demo-hidden-room', title: 'The Cosy Room', page: {
  "id": "cosy-room",
  "title": "A Little Search",
  "scene": {
    "mode": "single-image",
    "asset": "/assets/cozy-room.svg",
    "width": 960,
    "height": 1280
  },
  "targets": [
    {
      "id": "apple",
      "name": "Red apple",
      "required": true,
      "hitArea": {
        "type": "ellipse",
        "x": 258,
        "y": 490,
        "radiusX": 34,
        "radiusY": 38
      }
    },
    {
      "id": "umbrella",
      "name": "Blue umbrella",
      "required": true,
      "hitArea": {
        "type": "polygon",
        "points": [
          {
            "x": 706,
            "y": 365
          },
          {
            "x": 780,
            "y": 365
          },
          {
            "x": 808,
            "y": 500
          },
          {
            "x": 681,
            "y": 500
          }
        ]
      }
    },
    {
      "id": "key",
      "name": "Golden key",
      "required": true,
      "hitArea": {
        "type": "rectangle",
        "x": 716,
        "y": 1050,
        "width": 92,
        "height": 64
      }
    },
    {
      "id": "cup",
      "name": "Green cup",
      "required": true,
      "hitArea": {
        "type": "ellipse",
        "x": 493,
        "y": 825,
        "radiusX": 43,
        "radiusY": 38
      }
    },
    {
      "id": "star",
      "name": "Tiny star",
      "required": true,
      "hitArea": {
        "type": "polygon",
        "points": [
          {
            "x": 160,
            "y": 205
          },
          {
            "x": 174,
            "y": 235
          },
          {
            "x": 207,
            "y": 240
          },
          {
            "x": 183,
            "y": 263
          },
          {
            "x": 190,
            "y": 296
          },
          {
            "x": 160,
            "y": 280
          },
          {
            "x": 131,
            "y": 296
          },
          {
            "x": 138,
            "y": 263
          },
          {
            "x": 113,
            "y": 240
          },
          {
            "x": 146,
            "y": 235
          }
        ]
      }
    },
    {
      "id": "cupboard",
      "name": "Wooden cupboard",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 70,
        "y": 280,
        "width": 230,
        "height": 360
      },
      "interaction": {
        "id": "cupboard",
        "kind": "container",
        "initialState": "closed",
        "states": [
          {
            "id": "closed"
          },
          {
            "id": "open"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "drawer",
      "name": "Desk drawer",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 375,
        "y": 700,
        "width": 205,
        "height": 90
      },
      "interaction": {
        "id": "drawer",
        "kind": "container",
        "initialState": "closed",
        "states": [
          {
            "id": "closed"
          },
          {
            "id": "open"
          }
        ],
        "condition": {
          "type": "object_found",
          "objectId": "brass-key"
        },
        "blockedMessage": "Find the brass key first.",
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "switch",
      "name": "Wall light switch",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 815,
        "y": 280,
        "width": 75,
        "height": 105
      },
      "interaction": {
        "id": "switch",
        "kind": "toggle",
        "initialState": "off",
        "states": [
          {
            "id": "off"
          },
          {
            "id": "on"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "letter",
      "name": "Secret letter",
      "required": false,
      "visibleWhen": {
        "type": "state_is",
        "objectId": "drawer",
        "value": "open"
      },
      "hitArea": {
        "type": "rectangle",
        "x": 435,
        "y": 805,
        "width": 140,
        "height": 95
      },
      "interaction": {
        "id": "letter",
        "kind": "inspect",
        "initialState": "closed",
        "action": {
          "type": "inspect"
        },
        "modal": {
          "title": "A note from the owner",
          "body": "The safe code is 4812. The key is only the beginning…"
        }
      }
    },
    {
      "id": "safe",
      "name": "Combination safe",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 665,
        "y": 730,
        "width": 220,
        "height": 245
      },
      "interaction": {
        "id": "safe",
        "kind": "password",
        "initialState": "locked",
        "states": [
          {
            "id": "locked"
          },
          {
            "id": "unlocked"
          }
        ],
        "action": {
          "type": "password"
        },
        "password": {
          "expected": "4812",
          "successState": "unlocked",
          "failureMessage": "That code does not work. Check the letter again."
        }
      }
    },
    {
      "id": "day-night",
      "name": "Day / night control",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 60,
        "y": 95,
        "width": 150,
        "height": 95
      },
      "interaction": {
        "id": "day-night",
        "kind": "toggle",
        "initialState": "day",
        "states": [
          {
            "id": "day"
          },
          {
            "id": "night"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "brass-key",
      "name": "Brass key",
      "required": true,
      "visibleWhen": {
        "type": "state_is",
        "objectId": "cupboard",
        "value": "open"
      },
      "hitArea": {
        "type": "ellipse",
        "x": 180,
        "y": 540,
        "radiusX": 30,
        "radiusY": 18
      }
    },
    {
      "id": "final-token",
      "name": "Final token",
      "required": true,
      "visibleWhen": {
        "type": "state_is",
        "objectId": "safe",
        "value": "unlocked"
      },
      "hitArea": {
        "type": "ellipse",
        "x": 770,
        "y": 900,
        "radiusX": 32,
        "radiusY": 28
      }
    }
  ],
  "deviceGestures": {
    "enabled": true,
    "cooldownMs": 1200,
    "thresholds": {
      "shake": 17,
      "tiltDegrees": 32,
      "flipDegrees": 150,
      "rotateDegrees": 82
    },
    "mappings": {
      "shake": {
        "type": "hint",
        "targetId": "apple"
      },
      "tilt_left": {
        "type": "hint",
        "targetId": "umbrella"
      }
    }
  },
  "completion": {
    "heading": "Wonderful searching!",
    "message": "You found every hidden object in the room.",
    "buttonLabel": "Next",
    "action": {
      "type": "complete_game"
    }
  }
} };
