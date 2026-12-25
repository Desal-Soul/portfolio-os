import type { MetaCommande } from '../executeur';

import { CommandePwd     } from './pwd';
import { CommandeCd      } from './cd';
import { CommandeLs      } from './ls';
import { CommandeCat     } from './cat';
import { CommandeEcho    } from './echo';
import { CommandeMkdir   } from './mkdir';
import { CommandeTouch   } from './touch';
import { CommandeRm      } from './rm';
import { CommandeCp      } from './cp';
import { CommandeMv      } from './mv';
import { CommandeGrep    } from './grep';
import { CommandeHistory } from './history';
import { CommandeClear   } from './clear';
import { CommandeOpen    } from './open';
import { CommandeHelp    } from './help';

export function CreerCommandesBase(): Record<string, MetaCommande> {
  return {
    help: {
      gestionnaire: CommandeHelp,
      resume: 'Affiche la liste des commandes ou l’aide d’une commande',
      usage: 'help [commande]',
    },
    pwd: {
      gestionnaire: CommandePwd,
      resume: 'Affiche le dossier courant',
      usage: 'pwd',
    },
    cd: {
      gestionnaire: CommandeCd,
      resume: 'Change le dossier courant',
      usage: 'cd [dossier]',
    },
    ls: {
      gestionnaire: CommandeLs,
      resume: 'Liste le contenu d’un dossier',
      usage: 'ls [-a] [-l] [chemin...]',
    },
    cat: {
      gestionnaire: CommandeCat,
      resume: 'Affiche le contenu d’un ou plusieurs fichiers',
      usage: 'cat [fichier...]',
    },
    echo: {
      gestionnaire: CommandeEcho,
      resume: 'Affiche un texte sur la sortie standard',
      usage: 'echo [-n] [texte...]',
    },
    mkdir: {
      gestionnaire: CommandeMkdir,
      resume: 'Crée un ou plusieurs dossiers',
      usage: 'mkdir [-p] <dossier...>',
    },
    touch: {
      gestionnaire: CommandeTouch,
      resume: 'Crée un fichier vide ou met à jour sa date',
      usage: 'touch <fichier...>',
    },
    rm: {
      gestionnaire: CommandeRm,
      resume: 'Supprime des fichiers ou dossiers',
      usage: 'rm [-r] [-f] <chemin...>',
    },
    cp: {
      gestionnaire: CommandeCp,
      resume: 'Copie des fichiers ou dossiers',
      usage: 'cp [-r] <source...> <destination>',
    },
    mv: {
      gestionnaire: CommandeMv,
      resume: 'Déplace ou renomme des fichiers ou dossiers',
      usage: 'mv <source...> <destination>',
    },
    grep: {
      gestionnaire: CommandeGrep,
      resume: 'Filtre les lignes correspondant à un motif',
      usage: 'grep [-i] [-n] <motif> [fichier...]',
    },
    history: {
      gestionnaire: CommandeHistory,
      resume: 'Affiche l’historique des commandes',
      usage: 'history',
    },
    clear: {
      gestionnaire: CommandeClear,
      resume: 'Efface l’affichage de Konsole',
      usage: 'clear',
    },
    open: {
      gestionnaire: CommandeOpen,
      resume: 'Ouvre une application ou un fichier associé',
      usage: 'open <cible>',
    },
  };
}
